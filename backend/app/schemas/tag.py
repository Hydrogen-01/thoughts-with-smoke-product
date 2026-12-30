from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.health import UtcDatetime


class TagCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)


class TagUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)


class TagResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    name: str
    created_at: UtcDatetime
