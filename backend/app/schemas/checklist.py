from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.health import UtcDatetime


class ChecklistItemCreate(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    is_completed: bool = False
    position: int | None = Field(default=None, ge=0)


class ChecklistItemUpdate(BaseModel):
    text: str | None = Field(default=None, min_length=1, max_length=2000)
    is_completed: bool | None = None
    position: int | None = Field(default=None, ge=0)


class ChecklistReorderRequest(BaseModel):
    item_ids: list[UUID] = Field(..., min_length=0)


class ChecklistItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    note_id: UUID
    owner_id: UUID
    text: str
    is_completed: bool
    position: int
    created_at: UtcDatetime
    updated_at: UtcDatetime
