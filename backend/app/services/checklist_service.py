from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundAppError, ValidationAppError
from app.models.entities import ChecklistItem, Note, utc_now
from app.repositories.checklist_repo import ChecklistRepository
from app.repositories.note_repo import NoteRepository
from app.schemas.checklist import (
    ChecklistItemCreate,
    ChecklistItemUpdate,
    ChecklistReorderRequest,
)


class ChecklistService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._notes = NoteRepository(session)
        self._items = ChecklistRepository(session)

    async def _require_note(self, owner_id: UUID, note_id: UUID) -> Note:
        note = await self._notes.get_by_id(owner_id, note_id)
        if note is None:
            raise NotFoundAppError(f'Note "{note_id}" not found.')
        return note

    async def list_items(self, owner_id: UUID, note_id: UUID) -> list[ChecklistItem]:
        await self._require_note(owner_id, note_id)
        return await self._items.list_for_note(owner_id, note_id)

    async def create_item(
        self, owner_id: UUID, note_id: UUID, payload: ChecklistItemCreate
    ) -> ChecklistItem:
        note = await self._require_note(owner_id, note_id)
        text = payload.text.strip()
        if not text:
            raise ValidationAppError("Checklist item text cannot be empty.")

        position = (
            payload.position
            if payload.position is not None
            else (await self._items.max_position(owner_id, note_id)) + 1
        )
        now = utc_now()
        item = ChecklistItem(
            note_id=note_id,
            owner_id=owner_id,
            text=text,
            is_completed=payload.is_completed,
            position=position,
            created_at=now,
            updated_at=now,
        )
        note.updated_at = now
        await self._items.add(item)
        await self._session.commit()
        return item

    async def update_item(
        self,
        owner_id: UUID,
        note_id: UUID,
        item_id: UUID,
        payload: ChecklistItemUpdate,
    ) -> ChecklistItem:
        note = await self._require_note(owner_id, note_id)
        item = await self._items.get_by_id(owner_id, note_id, item_id)
        if item is None:
            raise NotFoundAppError(f'Checklist item "{item_id}" not found.')

        if payload.text is not None:
            text = payload.text.strip()
            if not text:
                raise ValidationAppError("Checklist item text cannot be empty.")
            item.text = text

        if payload.is_completed is not None:
            item.is_completed = payload.is_completed

        if payload.position is not None:
            item.position = payload.position

        now = utc_now()
        item.updated_at = now
        note.updated_at = now
        await self._session.commit()
        return item

    async def delete_item(self, owner_id: UUID, note_id: UUID, item_id: UUID) -> None:
        note = await self._require_note(owner_id, note_id)
        item = await self._items.get_by_id(owner_id, note_id, item_id)
        if item is None:
            raise NotFoundAppError(f'Checklist item "{item_id}" not found.')

        note.updated_at = utc_now()
        await self._items.delete(item)
        await self._session.commit()

    async def reorder_items(
        self, owner_id: UUID, note_id: UUID, payload: ChecklistReorderRequest
    ) -> list[ChecklistItem]:
        note = await self._require_note(owner_id, note_id)
        existing_items = await self._items.list_for_note(owner_id, note_id)
        by_id = {item.id: item for item in existing_items}

        seen: set[UUID] = set()
        for item_id in payload.item_ids:
            if item_id in seen:
                raise ValidationAppError("Duplicate item ID in reorder request.")
            if item_id not in by_id:
                raise NotFoundAppError(f'Checklist item "{item_id}" not found.')
            seen.add(item_id)

        if len(seen) != len(by_id):
            raise ValidationAppError("Reorder request must include all checklist items.")

        now = utc_now()
        for position, item_id in enumerate(payload.item_ids):
            item = by_id[item_id]
            item.position = position
            item.updated_at = now

        note.updated_at = now
        await self._session.commit()
        return await self._items.list_for_note(owner_id, note_id)
