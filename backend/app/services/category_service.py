from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ConflictAppError, NotFoundAppError, ValidationAppError
from app.models.entities import Category, utc_now
from app.repositories.category_repo import CategoryRepository
from app.schemas.category import CategoryCreate, CategoryUpdate


class CategoryService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._repo = CategoryRepository(session)

    async def list_categories(self, owner_id: UUID) -> list[Category]:
        return await self._repo.list_by_owner(owner_id)

    async def create_category(self, owner_id: UUID, payload: CategoryCreate) -> Category:
        name = payload.name.strip()
        if not name:
            raise ValidationAppError("Category name cannot be empty.")

        existing = await self._repo.get_by_name(owner_id, name)
        if existing is not None:
            raise ConflictAppError(f'Category "{name}" already exists.')

        category = Category(
            owner_id=owner_id,
            name=name,
            color=payload.color.strip() if payload.color else None,
        )
        await self._repo.add(category)
        await self._session.commit()
        return category

    async def update_category(
        self, owner_id: UUID, category_id: UUID, payload: CategoryUpdate
    ) -> Category:
        category = await self._repo.get_by_id(owner_id, category_id)
        if category is None:
            raise NotFoundAppError(f'Category "{category_id}" not found.')

        if payload.name is not None:
            name = payload.name.strip()
            if not name:
                raise ValidationAppError("Category name cannot be empty.")
            duplicate = await self._repo.get_by_name(owner_id, name, exclude_id=category_id)
            if duplicate is not None:
                raise ConflictAppError(f'Category "{name}" already exists.')
            category.name = name

        if "color" in payload.model_fields_set:
            category.color = payload.color.strip() if payload.color else None

        category.updated_at = utc_now()
        await self._session.commit()
        return category

    async def delete_category(self, owner_id: UUID, category_id: UUID) -> None:
        category = await self._repo.get_by_id(owner_id, category_id)
        if category is None:
            raise NotFoundAppError(f'Category "{category_id}" not found.')
        await self._repo.delete(category)
        await self._session.commit()
