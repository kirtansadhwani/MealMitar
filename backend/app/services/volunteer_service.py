from sqlalchemy import select
from app.extensions import db
from app.models import Claim, FoodListing, User, VolunteerTask
from app.services.audit_service import record_audit
from app.services.claim_service import complete_claim
from app.services.notification_service import create_notification
from app.services.ttl_service import sync_expired_states
from app.utils.time_utils import utc_now


class VolunteerError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


VALID_TRANSITIONS = {
    "ASSIGNED": {"PICKED_UP", "CANCELLED"},
    "PICKED_UP": {"DELIVERED"},
}


def accept_task(*, volunteer: User, task_id: int) -> VolunteerTask:
    """Concurrency-safe volunteer task acceptance using row-level locking."""
    sync_expired_states()
    now = utc_now()

    task = db.session.execute(
        select(VolunteerTask)
        .where(VolunteerTask.task_id == task_id)
        .with_for_update()
    ).scalar_one_or_none()
    if task is None:
        raise VolunteerError("Volunteer task not found.", 404)

    if task.status != "OPEN" or task.volunteer_id is not None:
        raise VolunteerError(
            f"This task is no longer open (status: {task.status}).", 409
        )

    claim = db.session.get(Claim, task.claim_id)
    if claim is None or claim.status != "ACTIVE_HOLD":
        task.status = "CANCELLED"
        db.session.commit()
        raise VolunteerError("The associated claim is no longer active.", 409)

    task.volunteer_id = volunteer.user_id
    task.status = "ASSIGNED"
    task.assigned_at = now

    record_audit(
        actor_id=volunteer.user_id,
        entity_type="VOLUNTEER_TASK",
        entity_id=task.task_id,
        action="VOLUNTEER_ACCEPTED",
        old_status="OPEN",
        new_status="ASSIGNED",
    )

    listing = db.session.get(FoodListing, claim.listing_id)
    for target_id in {claim.claimant_id, listing.donor_id if listing else None}:
        if target_id:
            create_notification(
                user_id=target_id,
                event_type="VOLUNTEER_ASSIGNED",
                title="Volunteer Assigned for Handoff",
                message=(
                    f"{volunteer.full_name} accepted the local pickup handoff "
                    f"for {listing.title if listing else 'your claim'}."
                ),
                related_entity_type="TASK",
                related_entity_id=task.task_id,
            )

    db.session.commit()
    return task


def update_task_status(
    *,
    volunteer: User,
    task_id: int,
    new_status: str,
    pickup_otp: str | None = None,
    delivery_otp: str | None = None,
    delivery_photo_url: str | None = None,
) -> VolunteerTask:
    """Transition an assigned volunteer task through PICKED_UP -> DELIVERED or CANCELLED."""
    sync_expired_states()
    target = (new_status or "").upper()
    now = utc_now()

    task = db.session.execute(
        select(VolunteerTask)
        .where(VolunteerTask.task_id == task_id)
        .with_for_update()
    ).scalar_one_or_none()
    if task is None:
        raise VolunteerError("Volunteer task not found.", 404)

    if task.volunteer_id != volunteer.user_id and volunteer.role != "ADMIN":
        raise VolunteerError("You are not assigned to this task.", 403)

    allowed = VALID_TRANSITIONS.get(task.status, set())
    if target not in allowed:
        raise VolunteerError(
            f"Invalid transition from {task.status} to {target}.", 409
        )

    old_status = task.status
    claim = db.session.get(Claim, task.claim_id)
    listing = db.session.get(FoodListing, claim.listing_id) if claim else None

    if target == "PICKED_UP":
        if pickup_otp is not None and pickup_otp.strip() and claim:
            if pickup_otp.strip().upper() != claim.pickup_code.upper():
                raise VolunteerError("Invalid Pickup OTP. Ask the donor for the 6-digit Pickup OTP.", 400)
            claim.pickup_verified_at = now
        task.status = "PICKED_UP"
        task.picked_up_at = now
        record_audit(
            actor_id=volunteer.user_id,
            entity_type="VOLUNTEER_TASK",
            entity_id=task.task_id,
            action="MARKED_PICKED_UP",
            old_status=old_status,
            new_status="PICKED_UP",
        )
        if claim:
            create_notification(
                user_id=claim.claimant_id,
                event_type="VOLUNTEER_UPDATE",
                title="Food Picked Up by Volunteer",
                message=(
                    f"{volunteer.full_name} has picked up "
                    f"{listing.title if listing else 'your food'} and is on the way."
                ),
                related_entity_type="TASK",
                related_entity_id=task.task_id,
            )
        db.session.commit()
        return task

    if target == "DELIVERED":
        if delivery_otp is not None and delivery_otp.strip() and claim:
            expected = (claim.delivery_otp or claim.pickup_code).upper()
            if delivery_otp.strip().upper() != expected:
                raise VolunteerError("Invalid Delivery OTP. Verify the 6-digit code with the recipient.", 400)
        task.status = "DELIVERED"
        task.delivered_at = now
        record_audit(
            actor_id=volunteer.user_id,
            entity_type="VOLUNTEER_TASK",
            entity_id=task.task_id,
            action="MARKED_DELIVERED",
            old_status=old_status,
            new_status="DELIVERED",
        )
        db.session.flush()
        if claim and claim.status == "ACTIVE_HOLD":
            complete_claim(
                user=volunteer,
                claim_id=claim.claim_id,
                delivery_otp=delivery_otp,
                delivery_photo_url=delivery_photo_url,
            )
        else:
            db.session.commit()
        return task

    # CANCELLED by volunteer before pickup -> reopen task for another volunteer if claim active
    if claim and claim.status == "ACTIVE_HOLD":
        task.status = "OPEN"
        task.volunteer_id = None
        task.assigned_at = None
        record_audit(
            actor_id=volunteer.user_id,
            entity_type="VOLUNTEER_TASK",
            entity_id=task.task_id,
            action="VOLUNTEER_UNASSIGNED_REOPENED",
            old_status=old_status,
            new_status="OPEN",
        )
        create_notification(
            user_id=claim.claimant_id,
            event_type="VOLUNTEER_UPDATE",
            title="Volunteer Cancelled — Task Reopened",
            message="The volunteer withdrew before pickup; your handoff task is back in the open queue.",
            related_entity_type="TASK",
            related_entity_id=task.task_id,
        )
    else:
        task.status = "CANCELLED"
        record_audit(
            actor_id=volunteer.user_id,
            entity_type="VOLUNTEER_TASK",
            entity_id=task.task_id,
            action="TASK_CANCELLED",
            old_status=old_status,
            new_status="CANCELLED",
        )
    db.session.commit()
    return task
