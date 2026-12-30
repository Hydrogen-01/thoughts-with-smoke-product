from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import ChecklistItem


class ChecklistRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_for_note(self, owner_id: UUID, note_id: UUID) -> list[ChecklistItem]:
        stmt = (
            select(ChecklistItem)
            .where(ChecklistItem.note_id == note_id, ChecklistItem.owner_id == owner_id)
            .order_by(ChecklistItem.position.asc(), ChecklistItem.created_at.asc())
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_by_id(
        self, owner_id: UUID, note_id: UUID, item_id: UUID
    ) -> ChecklistItem | None:
        stmt = select(ChecklistItem).where(
            ChecklistItem.id == item_id,
            ChecklistItem.note_id == note_id,
            ChecklistItem.owner_id == owner_id,
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def max_position(self, owner_id: UUID, note_id: UUID) -> int:
        stmt = select(func.max(ChecklistItem.position)).where(
            ChecklistItem.note_id == note_id,
            ChecklistItem.owner_id == owner_id,
        )
        result = await self._session.execute(stmt)
        val = result.scalar_one_or_none()
        return -1 if val is None else int(val)

    async def add(self, item: ChecklistItem) -> ChecklistItem:
        self._session.add(item)
        await self._session.flush()
        return item

    async def delete(self, item: ChecklistItem) -> None:
        await self._session.delete(item)
        await self._session.flush()
