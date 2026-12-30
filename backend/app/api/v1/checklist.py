from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.security import AuthenticatedUser
from app.schemas.checklist import (
    ChecklistItemCreate,
    ChecklistItemResponse,
    ChecklistItemUpdate,
    ChecklistReorderRequest,
)
from app.services.checklist_service import ChecklistService

router = APIRouter(prefix="/notes/{note_id}/checklist-items", tags=["checklist"])


@router.get("", response_model=list[ChecklistItemResponse], summary="List checklist items")
async def list_checklist_items(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[ChecklistItemResponse]:
    items = await ChecklistService(session).list_items(user.id, note_id)
    return [ChecklistItemResponse.model_validate(item) for item in items]


@router.post(
    "",
    response_model=ChecklistItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a checklist item",
)
async def create_checklist_item(
    note_id: UUID,
    payload: ChecklistItemCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ChecklistItemResponse:
    item = await ChecklistService(session).create_item(user.id, note_id, payload)
    return ChecklistItemResponse.model_validate(item)


@router.post(
    "/reorder",
    response_model=list[ChecklistItemResponse],
    summary="Reorder checklist items",
)
async def reorder_checklist_items(
    note_id: UUID,
    payload: ChecklistReorderRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[ChecklistItemResponse]:
    items = await ChecklistService(session).reorder_items(user.id, note_id, payload)
    return [ChecklistItemResponse.model_validate(item) for item in items]


@router.patch(
    "/{item_id}",
    response_model=ChecklistItemResponse,
    summary="Update a checklist item",
)
async def update_checklist_item(
    note_id: UUID,
    item_id: UUID,
    payload: ChecklistItemUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ChecklistItemResponse:
    item = await ChecklistService(session).update_item(user.id, note_id, item_id, payload)
    return ChecklistItemResponse.model_validate(item)


@router.delete(
    "/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a checklist item",
)
async def delete_checklist_item(
    note_id: UUID,
    item_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    await ChecklistService(session).delete_item(user.id, note_id, item_id)
