from datetime import datetime, timezone


def utc_now() -> datetime:
    """Return naive UTC datetime consistent with MySQL DATETIME columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def parse_iso_utc(value: str) -> datetime:
    """Parse an ISO-8601 timestamp (with or without Z/offset) to naive UTC datetime."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Timestamp must be a non-empty ISO-8601 string.")
    normalized = value.strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def isoformat_utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
