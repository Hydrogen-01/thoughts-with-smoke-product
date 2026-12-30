from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import Tag


class TagRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_by_owner(self, owner_id: UUID) -> list[Tag]:
        stmt = (
            select(Tag)
            .where(Tag.owner_id == owner_id)
            .order_by(func.lower(Tag.name), Tag.name)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_by_id(self, owner_id: UUID, tag_id: UUID) -> Tag | None:
        stmt = select(Tag).where(Tag.id == tag_id, Tag.owner_id == owner_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_ids(self, owner_id: UUID, tag_ids: list[UUID]) -> list[Tag]:
        if not tag_ids:
            return []
        stmt = select(Tag).where(Tag.owner_id == owner_id, Tag.id.in_(tag_ids))
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_by_name(
        self, owner_id: UUID, name: str, *, exclude_id: UUID | None = None
    ) -> Tag | None:
        stmt = select(Tag).where(
            Tag.owner_id == owner_id,
            func.lower(Tag.name) == name.lower(),
        )
        if exclude_id is not None:
            stmt = stmt.where(Tag.id != exclude_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def add(self, tag: Tag) -> Tag:
        self._session.add(tag)
        await self._session.flush()
        return tag

    async def delete(self, tag: Tag) -> None:
        await self._session.delete(tag)
        await self._session.flush()
