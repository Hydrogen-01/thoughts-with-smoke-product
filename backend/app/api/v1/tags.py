from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.security import AuthenticatedUser
from app.schemas.tag import TagCreate, TagResponse, TagUpdate
from app.services.tag_service import TagService

router = APIRouter(prefix="/tags", tags=["tags"])


@router.get("", response_model=list[TagResponse], summary="List tags")
async def list_tags(
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> list[TagResponse]:
    tags = await TagService(session).list_tags(user.id)
    return [TagResponse.model_validate(t) for t in tags]


@router.post(
    "",
    response_model=TagResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a tag",
)
async def create_tag(
    payload: TagCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> TagResponse:
    tag = await TagService(session).create_tag(user.id, payload)
    return TagResponse.model_validate(tag)


@router.patch("/{tag_id}", response_model=TagResponse, summary="Update a tag")
async def update_tag(
    tag_id: UUID,
    payload: TagUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> TagResponse:
    tag = await TagService(session).update_tag(user.id, tag_id, payload)
    return TagResponse.model_validate(tag)


@router.delete(
    "/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a tag",
)
async def delete_tag(
    tag_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    await TagService(session).delete_tag(user.id, tag_id)
