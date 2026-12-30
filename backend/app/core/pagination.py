import base64
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from app.core.errors import ValidationAppError


def ensure_utc(dt: datetime) -> datetime:
    """Normalize a datetime (possibly naive from SQLite) to timezone-aware UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def format_utc_iso(dt: datetime) -> str:
    """Format datetime as ISO-8601 UTC string with 'Z' suffix."""
    return ensure_utc(dt).isoformat().replace("+00:00", "Z")


@dataclass(frozen=True, slots=True)
class NoteCursor:
    updated_at: datetime
    id: UUID


def encode_cursor(updated_at: datetime, note_id: UUID) -> str:
    """Encode (updated_at, id) keyset cursor matching frontend { t, id } contract."""
    payload = {"t": format_utc_iso(updated_at), "id": str(note_id)}
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    return base64.b64encode(raw).decode("ascii")


def decode_cursor(cursor: str) -> NoteCursor:
    """Decode and strictly validate a Base64 keyset pagination cursor."""
    if not cursor or not isinstance(cursor, str):
        raise ValidationAppError("Invalid pagination cursor format.")

    try:
        decoded_bytes = base64.b64decode(cursor.encode("ascii"), validate=True)
        payload = json.loads(decoded_bytes.decode("utf-8"))
        if not isinstance(payload, dict) or "t" not in payload or "id" not in payload:
            raise ValueError("Missing cursor keys")
        raw_t = payload["t"]
        raw_id = payload["id"]
        if not isinstance(raw_t, str) or not isinstance(raw_id, str):
            raise ValueError("Invalid cursor value types")
        parsed_dt = ensure_utc(datetime.fromisoformat(raw_t.replace("Z", "+00:00")))
        parsed_id = UUID(raw_id)
        return NoteCursor(updated_at=parsed_dt, id=parsed_id)
    except (ValueError, TypeError, json.JSONDecodeError) as exc:
        raise ValidationAppError("Invalid pagination cursor format.") from exc
