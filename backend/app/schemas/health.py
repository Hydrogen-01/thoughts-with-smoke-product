from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, PlainSerializer

from app.core.pagination import format_utc_iso

UtcDatetime = Annotated[datetime, PlainSerializer(format_utc_iso, return_type=str)]


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    timestamp: UtcDatetime
