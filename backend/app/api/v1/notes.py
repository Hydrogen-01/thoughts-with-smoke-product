from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.core.errors import ValidationAppError
from app.core.security import AuthenticatedUser
from app.schemas.note import NoteCreate, NoteResponse, NoteUpdate, PaginatedResponse
from app.services.note_service import NoteService

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("", response_model=PaginatedResponse[NoteResponse], summary="List notes")
async def list_notes(
    query: str | None = Query(default=None),
    category_id: str | None = Query(default=None),
    tag_id: UUID | None = Query(default=None),
    pinned: bool | None = Query(default=None),
    archived: bool | None = Query(default=None),
    trashed: bool = Query(default=False),
    limit: int = Query(default=20, ge=1, le=100),
    cursor: str | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> PaginatedResponse[NoteResponse]:
    parsed_category_id: UUID | None = None
    filter_uncategorized = False
    if category_id is not None:
        if category_id.lower() == "null":
            filter_uncategorized = True
        else:
            try:
                parsed_category_id = UUID(category_id)
            except ValueError as exc:
                raise ValidationAppError("Invalid category_id UUID.") from exc

    service = NoteService(session)
    return await service.list_notes(
        owner_id=user.id,
        query=query,
        category_id=parsed_category_id,
        filter_uncategorized=filter_uncategorized,
        tag_id=tag_id,
        pinned=pinned,
        archived=archived,
        trashed=trashed,
        limit=limit,
        cursor=cursor,
    )


@router.post(
    "",
    response_model=NoteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a note",
)
async def create_note(
    payload: NoteCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).create_note(user.id, payload)
    return NoteResponse.model_validate(note)


@router.get("/{note_id}", response_model=NoteResponse, summary="Get a note by ID")
async def get_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).get_note(user.id, note_id)
    return NoteResponse.model_validate(note)


@router.patch("/{note_id}", response_model=NoteResponse, summary="Update a note")
async def update_note(
    note_id: UUID,
    payload: NoteUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).update_note(user.id, note_id, payload)
    return NoteResponse.model_validate(note)


@router.delete("/{note_id}", response_model=NoteResponse, summary="Soft-delete a note")
async def soft_delete_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).soft_delete_note(user.id, note_id)
    return NoteResponse.model_validate(note)


@router.post("/{note_id}/restore", response_model=NoteResponse, summary="Restore a note")
async def restore_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).restore_note(user.id, note_id)
    return NoteResponse.model_validate(note)


@router.delete(
    "/{note_id}/permanent",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Permanently delete a note",
)
async def permanent_delete_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    await NoteService(session).permanent_delete_note(user.id, note_id)


@router.post("/{note_id}/pin", response_model=NoteResponse, summary="Pin a note")
async def pin_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).set_pinned(user.id, note_id, pinned=True)
    return NoteResponse.model_validate(note)


@router.delete("/{note_id}/pin", response_model=NoteResponse, summary="Unpin a note")
async def unpin_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).set_pinned(user.id, note_id, pinned=False)
    return NoteResponse.model_validate(note)


@router.post("/{note_id}/archive", response_model=NoteResponse, summary="Archive a note")
async def archive_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).set_archived(user.id, note_id, archived=True)
    return NoteResponse.model_validate(note)


@router.delete("/{note_id}/archive", response_model=NoteResponse, summary="Unarchive a note")
async def unarchive_note(
    note_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).set_archived(user.id, note_id, archived=False)
    return NoteResponse.model_validate(note)


@router.post(
    "/{note_id}/tags/{tag_id}",
    response_model=NoteResponse,
    summary="Associate a tag with a note",
)
async def add_tag_to_note(
    note_id: UUID,
    tag_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).add_tag(user.id, note_id, tag_id)
    return NoteResponse.model_validate(note)


@router.delete(
    "/{note_id}/tags/{tag_id}",
    response_model=NoteResponse,
    summary="Disassociate a tag from a note",
)
async def remove_tag_from_note(
    note_id: UUID,
    tag_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NoteResponse:
    note = await NoteService(session).remove_tag(user.id, note_id, tag_id)
    return NoteResponse.model_validate(note)
