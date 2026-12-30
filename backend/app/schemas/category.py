from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.health import UtcDatetime


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    color: str | None = Field(default=None, max_length=32)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    color: str | None = Field(default=None, max_length=32)


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    name: str
    color: str | None
    created_at: UtcDatetime
    updated_at: UtcDatetime
