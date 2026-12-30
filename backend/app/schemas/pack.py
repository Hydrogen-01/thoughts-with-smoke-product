from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

PACK_CAPACITY = 10


class PackStateResponse(BaseModel):
    smoked_count: int
    total_smoked: int
    pack_capacity: int = PACK_CAPACITY
    updated_at: datetime | None = None


class PackStateUpdateRequest(BaseModel):
    action: Literal["ash", "refill"] | None = None
    smoked_count: int | None = Field(default=None, ge=0, le=PACK_CAPACITY)
    total_smoked: int | None = Field(default=None, ge=0)
