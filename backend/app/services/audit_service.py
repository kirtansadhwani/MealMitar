from app.extensions import db
from app.models import AuditLog


def record_audit(
    *,
    actor_id: int | None,
    entity_type: str,
    entity_id: int,
    action: str,
    old_status: str | None = None,
    new_status: str | None = None,
    details: dict | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_id=actor_id,
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        old_status=old_status,
        new_status=new_status,
        details=details,
    )
    db.session.add(entry)
    return entry
