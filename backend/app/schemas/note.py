from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.category import CategoryResponse
from app.schemas.checklist import ChecklistItemResponse
from app.schemas.health import UtcDatetime
from app.schemas.tag import TagResponse

NoteType = Literal["text", "checklist"]


class NoteCreate(BaseModel):
    title: str = Field(default="", max_length=300)
    content: str = Field(default="")
    note_type: NoteType = "text"
    category_id: UUID | None = None
    tag_ids: list[UUID] = Field(default_factory=list)


class NoteUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=300)
    content: str | None = None
    note_type: NoteType | None = None
    category_id: UUID | None = None
    tag_ids: list[UUID] | None = None
    is_pinned: bool | None = None
    is_archived: bool | None = None


class NoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    title: str
    content: str
    note_type: NoteType
    category_id: UUID | None
    is_pinned: bool
    is_archived: bool
    deleted_at: UtcDatetime | None
    created_at: UtcDatetime
    updated_at: UtcDatetime
    category: CategoryResponse | None = None
    tags: list[TagResponse] = Field(default_factory=list)
    checklist_items: list[ChecklistItemResponse] = Field(default_factory=list)


class PaginatedResponse[T](BaseModel):
    items: list[T]
    next_cursor: str | None
    has_more: bool
    total_count: int | None = None
