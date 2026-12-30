from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.pagination import NoteCursor
from app.models.entities import Note, NoteTag


class NoteRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def _base_filtered_stmt(
        self,
        *,
        owner_id: UUID,
        query: str | None = None,
        category_id: UUID | None = None,
        filter_uncategorized: bool = False,
        tag_id: UUID | None = None,
        pinned: bool | None = None,
        archived: bool | None = None,
        trashed: bool = False,
    ):
        stmt = select(Note).where(Note.owner_id == owner_id)

        if trashed:
            stmt = stmt.where(Note.deleted_at.is_not(None))
        else:
            stmt = stmt.where(Note.deleted_at.is_(None))
            if archived is True:
                stmt = stmt.where(Note.is_archived.is_(True))
            else:
                stmt = stmt.where(Note.is_archived.is_(False))

        if pinned is not None:
            stmt = stmt.where(Note.is_pinned.is_(pinned))

        if filter_uncategorized:
            stmt = stmt.where(Note.category_id.is_(None))
        elif category_id is not None:
            stmt = stmt.where(Note.category_id == category_id)

        if tag_id is not None:
            stmt = stmt.join(NoteTag, NoteTag.note_id == Note.id).where(NoteTag.tag_id == tag_id)

        if query:
            term = query.strip()
            if term:
                pattern = f"%{term.lower()}%"
                stmt = stmt.where(
                    or_(
                        func.lower(Note.title).like(pattern),
                        func.lower(Note.content).like(pattern),
                    )
                )

        return stmt

    async def list_notes(
        self,
        *,
        owner_id: UUID,
        query: str | None = None,
        category_id: UUID | None = None,
        filter_uncategorized: bool = False,
        tag_id: UUID | None = None,
        pinned: bool | None = None,
        archived: bool | None = None,
        trashed: bool = False,
        limit: int = 20,
        cursor: NoteCursor | None = None,
    ) -> tuple[list[Note], int, bool]:
        filtered_stmt = self._base_filtered_stmt(
            owner_id=owner_id,
            query=query,
            category_id=category_id,
            filter_uncategorized=filter_uncategorized,
            tag_id=tag_id,
            pinned=pinned,
            archived=archived,
            trashed=trashed,
        )

        count_stmt = select(func.count()).select_from(filtered_stmt.subquery())
        total_count = int((await self._session.execute(count_stmt)).scalar_one())

        page_stmt = filtered_stmt.options(
            selectinload(Note.category),
            selectinload(Note.tags),
            selectinload(Note.checklist_items),
        )

        if cursor is not None:
            page_stmt = page_stmt.where(
                or_(
                    Note.updated_at < cursor.updated_at,
                    and_(Note.updated_at == cursor.updated_at, Note.id < cursor.id),
                )
            )

        page_stmt = page_stmt.order_by(Note.updated_at.desc(), Note.id.desc()).limit(limit + 1)
        rows = list((await self._session.execute(page_stmt)).scalars().all())
        has_more = len(rows) > limit
        return rows[:limit], total_count, has_more

    async def get_by_id(self, owner_id: UUID, note_id: UUID) -> Note | None:
        stmt = (
            select(Note)
            .where(Note.id == note_id, Note.owner_id == owner_id)
            .options(
                selectinload(Note.category),
                selectinload(Note.tags),
                selectinload(Note.checklist_items),
            )
            .execution_options(populate_existing=True)
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def add(self, note: Note) -> Note:
        self._session.add(note)
        await self._session.flush()
        return note

    async def delete(self, note: Note) -> None:
        await self._session.delete(note)
        await self._session.flush()
