from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundAppError, ValidationAppError
from app.core.pagination import decode_cursor, encode_cursor
from app.models.entities import Note, utc_now
from app.repositories.category_repo import CategoryRepository
from app.repositories.note_repo import NoteRepository
from app.repositories.tag_repo import TagRepository
from app.schemas.note import NoteCreate, NoteResponse, NoteUpdate, PaginatedResponse


class NoteService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._notes = NoteRepository(session)
        self._categories = CategoryRepository(session)
        self._tags = TagRepository(session)

    async def _require_note(self, owner_id: UUID, note_id: UUID) -> Note:
        note = await self._notes.get_by_id(owner_id, note_id)
        if note is None:
            raise NotFoundAppError(f'Note "{note_id}" not found.')
        return note

    async def _require_category(self, owner_id: UUID, category_id: UUID) -> None:
        category = await self._categories.get_by_id(owner_id, category_id)
        if category is None:
            raise NotFoundAppError(f'Category "{category_id}" not found.')

    async def _resolve_tags(self, owner_id: UUID, tag_ids: list[UUID]):
        unique_ids = list(dict.fromkeys(tag_ids))
        if not unique_ids:
            return []
        found = await self._tags.get_by_ids(owner_id, unique_ids)
        if len(found) != len(unique_ids):
            found_ids = {t.id for t in found}
            missing = next(tid for tid in unique_ids if tid not in found_ids)
            raise NotFoundAppError(f'Tag "{missing}" not found.')
        return found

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
        cursor: str | None = None,
    ) -> PaginatedResponse[NoteResponse]:
        if limit < 1 or limit > 100:
            raise ValidationAppError("Pagination limit must be between 1 and 100.")

        decoded_cursor = decode_cursor(cursor) if cursor else None

        notes, total_count, has_more = await self._notes.list_notes(
            owner_id=owner_id,
            query=query,
            category_id=category_id,
            filter_uncategorized=filter_uncategorized,
            tag_id=tag_id,
            pinned=pinned,
            archived=archived,
            trashed=trashed,
            limit=limit,
            cursor=decoded_cursor,
        )

        next_cursor = None
        if has_more and notes:
            last = notes[-1]
            next_cursor = encode_cursor(last.updated_at, last.id)

        return PaginatedResponse[NoteResponse](
            items=[NoteResponse.model_validate(n) for n in notes],
            next_cursor=next_cursor,
            has_more=has_more,
            total_count=total_count,
        )

    async def get_note(self, owner_id: UUID, note_id: UUID) -> Note:
        return await self._require_note(owner_id, note_id)

    async def create_note(self, owner_id: UUID, payload: NoteCreate) -> Note:
        title = payload.title.strip() or "Untitled Note"

        if payload.category_id is not None:
            await self._require_category(owner_id, payload.category_id)

        resolved_tags = await self._resolve_tags(owner_id, payload.tag_ids)
        now = utc_now()

        note = Note(
            owner_id=owner_id,
            title=title,
            content=payload.content,
            note_type=payload.note_type,
            category_id=payload.category_id,
            is_pinned=False,
            is_archived=False,
            deleted_at=None,
            created_at=now,
            updated_at=now,
            tags=resolved_tags,
        )
        await self._notes.add(note)
        await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def update_note(self, owner_id: UUID, note_id: UUID, payload: NoteUpdate) -> Note:
        note = await self._require_note(owner_id, note_id)
        fields = payload.model_fields_set

        if "title" in fields and payload.title is not None:
            note.title = payload.title.strip() or "Untitled Note"

        if "content" in fields and payload.content is not None:
            note.content = payload.content

        if "note_type" in fields and payload.note_type is not None:
            note.note_type = payload.note_type

        if "category_id" in fields:
            if payload.category_id is not None:
                await self._require_category(owner_id, payload.category_id)
            note.category_id = payload.category_id

        if "tag_ids" in fields and payload.tag_ids is not None:
            note.tags = await self._resolve_tags(owner_id, payload.tag_ids)

        if "is_pinned" in fields and payload.is_pinned is not None:
            note.is_pinned = payload.is_pinned

        if "is_archived" in fields and payload.is_archived is not None:
            note.is_archived = payload.is_archived

        note.updated_at = utc_now()
        await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def soft_delete_note(self, owner_id: UUID, note_id: UUID) -> Note:
        note = await self._require_note(owner_id, note_id)
        now = utc_now()
        note.deleted_at = now
        note.is_pinned = False
        note.updated_at = now
        await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def restore_note(self, owner_id: UUID, note_id: UUID) -> Note:
        note = await self._require_note(owner_id, note_id)
        note.deleted_at = None
        note.updated_at = utc_now()
        await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def permanent_delete_note(self, owner_id: UUID, note_id: UUID) -> None:
        note = await self._require_note(owner_id, note_id)
        await self._notes.delete(note)
        await self._session.commit()

    async def set_pinned(self, owner_id: UUID, note_id: UUID, *, pinned: bool) -> Note:
        note = await self._require_note(owner_id, note_id)
        note.is_pinned = pinned
        note.updated_at = utc_now()
        await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def set_archived(self, owner_id: UUID, note_id: UUID, *, archived: bool) -> Note:
        note = await self._require_note(owner_id, note_id)
        note.is_archived = archived
        if archived:
            note.is_pinned = False
        note.updated_at = utc_now()
        await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def add_tag(self, owner_id: UUID, note_id: UUID, tag_id: UUID) -> Note:
        note = await self._require_note(owner_id, note_id)
        tag = await self._tags.get_by_id(owner_id, tag_id)
        if tag is None:
            raise NotFoundAppError(f'Tag "{tag_id}" not found.')
        if all(t.id != tag.id for t in note.tags):
            note.tags.append(tag)
            note.updated_at = utc_now()
            await self._session.commit()
        return await self._require_note(owner_id, note.id)

    async def remove_tag(self, owner_id: UUID, note_id: UUID, tag_id: UUID) -> Note:
        note = await self._require_note(owner_id, note_id)
        tag = await self._tags.get_by_id(owner_id, tag_id)
        if tag is None:
            raise NotFoundAppError(f'Tag "{tag_id}" not found.')
        remaining = [t for t in note.tags if t.id != tag_id]
        if len(remaining) != len(note.tags):
            note.tags = remaining
            note.updated_at = utc_now()
            await self._session.commit()
        return await self._require_note(owner_id, note.id)
