from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictAppError, NotFoundAppError, ValidationAppError
from app.models.entities import Tag
from app.repositories.tag_repo import TagRepository
from app.schemas.tag import TagCreate, TagUpdate


class TagService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._repo = TagRepository(session)

    async def list_tags(self, owner_id: UUID) -> list[Tag]:
        return await self._repo.list_by_owner(owner_id)

    async def create_tag(self, owner_id: UUID, payload: TagCreate) -> Tag:
        name = payload.name.strip().lstrip("#")
        if not name:
            raise ValidationAppError("Tag name cannot be empty.")

        existing = await self._repo.get_by_name(owner_id, name)
        if existing is not None:
            raise ConflictAppError(f'Tag "{name}" already exists.')

        tag = Tag(owner_id=owner_id, name=name)
        await self._repo.add(tag)
        await self._session.commit()
        return tag

    async def update_tag(self, owner_id: UUID, tag_id: UUID, payload: TagUpdate) -> Tag:
        tag = await self._repo.get_by_id(owner_id, tag_id)
        if tag is None:
            raise NotFoundAppError(f'Tag "{tag_id}" not found.')

        name = payload.name.strip().lstrip("#")
        if not name:
            raise ValidationAppError("Tag name cannot be empty.")

        duplicate = await self._repo.get_by_name(owner_id, name, exclude_id=tag_id)
        if duplicate is not None:
            raise ConflictAppError(f'Tag "{name}" already exists.')

        tag.name = name
        await self._session.commit()
        return tag

    async def delete_tag(self, owner_id: UUID, tag_id: UUID) -> None:
        tag = await self._repo.get_by_id(owner_id, tag_id)
        if tag is None:
            raise NotFoundAppError(f'Tag "{tag_id}" not found.')
        await self._repo.delete(tag)
        await self._session.commit()
