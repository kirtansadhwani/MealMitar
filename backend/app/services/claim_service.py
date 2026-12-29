import secrets
import string
from datetime import timedelta
from flask import current_app
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, OperationalError

from app.extensions import db
from app.models import Claim, DonationRecord, FoodListing, User, VolunteerTask
from app.services.audit_service import record_audit
from app.services.notification_service import create_notification
from app.services.ttl_service import sync_expired_states
from app.utils.time_utils import utc_now


class ClaimError(Exception):
    def __init__(self, message: str, status_code: int = 400, current_status: str | None = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.current_status = current_status


def _generate_pickup_code() -> str:
    """Generate a clear 6-digit numeric OTP for doorstep pickup/delivery handshakes."""
    return "".join(secrets.choice(string.digits) for _ in range(6))


def create_atomic_claim(
    *,
    claimant: User,
    listing_id: int,
    needs_volunteer: bool = False,
    dropoff_address: str | None = None,
    dropoff_lat: float | None = None,
    dropoff_lng: float | None = None,
    handoff_notes: str | None = None,
) -> Claim:
    """
    Execute concurrency-safe claim reservation using a database transaction and
    row-level locking (SELECT ... FOR UPDATE) per FR-CLM-002..010 & NFR-PERF-002.
    """
    if claimant.role not in ("RECIPIENT", "NGO"):
        raise ClaimError("Only individual recipients and verified NGOs may claim listings.", 403)

    # First ensure expired listings/holds are synchronized
    sync_expired_states()

    now = utc_now()
    hold_minutes = current_app.config.get("RESERVATION_HOLD_MINUTES", 30)
    max_individual_active = current_app.config.get("INDIVIDUAL_MAX_ACTIVE_CLAIMS", 2)

    try:
        # Row-level lock on the target listing inside an explicit ACID transaction
        stmt = (
            select(FoodListing)
            .where(FoodListing.listing_id == listing_id)
            .with_for_update()
        )
        listing = db.session.execute(stmt).scalar_one_or_none()

        if listing is None:
            raise ClaimError("Food listing not found.", 404)

        # Verify authoritative listing state & collection deadline
        if listing.collection_deadline <= now:
            if listing.status == "AVAILABLE":
                listing.status = "EXPIRED"
                db.session.commit()
            raise ClaimError(
                "This listing's collection deadline has already passed.",
                409,
                current_status="EXPIRED",
            )

        if listing.status != "AVAILABLE":
            raise ClaimError(
                f"This listing is no longer available (current status: {listing.status}).",
                409,
                current_status=listing.status,
            )

        # Role & NGO verification gates (FR-CLM-010, BR-008, BR-009)
        if listing.is_bulk and not claimant.is_verified_ngo:
            raise ClaimError(
                "Bulk listings require an administrator-verified NGO account.",
                403,
                current_status=listing.status,
            )

        if claimant.role == "RECIPIENT":
            active_count = Claim.query.filter_by(
                claimant_id=claimant.user_id, status="ACTIVE_HOLD"
            ).count()
            if active_count >= max_individual_active:
                raise ClaimError(
                    f"Individual recipients may hold at most {max_individual_active} active reservations at a time.",
                    409,
                )

        # Cap hold expiration at the donor's collection deadline (FR-CLM-008)
        hold_expires_at = min(
            now + timedelta(minutes=hold_minutes), listing.collection_deadline
        )

        claim = Claim(
            listing_id=listing.listing_id,
            claimant_id=claimant.user_id,
            needs_volunteer=bool(needs_volunteer),
            status="ACTIVE_HOLD",
            hold_expires_at=hold_expires_at,
            pickup_code=_generate_pickup_code(),
            delivery_otp=_generate_pickup_code(),
            claimed_at=now,
        )
        claim.sync_active_lock()

        listing.status = "RESERVED"
        db.session.add(claim)
        db.session.flush()  # Populate claim_id & enforce unique lock before commit

        if needs_volunteer:
            resolved_dropoff = (dropoff_address or claimant.default_address or "").strip()
            if not resolved_dropoff:
                raise ClaimError(
                    "Please provide a drop-off address when requesting volunteer handoff.",
                    400,
                )
            task = VolunteerTask(
                claim_id=claim.claim_id,
                dropoff_address=resolved_dropoff,
                dropoff_lat=dropoff_lat if dropoff_lat is not None else claimant.default_lat,
                dropoff_lng=dropoff_lng if dropoff_lng is not None else claimant.default_lng,
                status="OPEN",
                handoff_notes=(handoff_notes or "").strip() or None,
            )
            db.session.add(task)
            db.session.flush()
            record_audit(
                actor_id=claimant.user_id,
                entity_type="VOLUNTEER_TASK",
                entity_id=task.task_id,
                action="TASK_CREATED",
                old_status=None,
                new_status="OPEN",
            )

        record_audit(
            actor_id=claimant.user_id,
            entity_type="CLAIM",
            entity_id=claim.claim_id,
            action="CLAIM_RESERVED",
            old_status="AVAILABLE",
            new_status="ACTIVE_HOLD",
            details={"listing_id": listing.listing_id, "needs_volunteer": bool(needs_volunteer)},
        )

        create_notification(
            user_id=listing.donor_id,
            event_type="CLAIM_CONFIRMED",
            title="Your Listing Was Claimed",
            message=(
                f"{listing.title} has been reserved. Share Pickup OTP {claim.pickup_code} "
                f"at your doorstep when the food is collected."
            ),
            related_entity_type="CLAIM",
            related_entity_id=claim.claim_id,
        )
        create_notification(
            user_id=claimant.user_id,
            event_type="CLAIM_CONFIRMED",
            title="Reservation Confirmed",
            message=(
                f"You reserved {listing.title}. Your Delivery OTP is {claim.delivery_otp} "
                f"(share with the volunteer/donor upon receiving the food)."
            ),
            related_entity_type="CLAIM",
            related_entity_id=claim.claim_id,
        )

        db.session.commit()
        return claim

    except (IntegrityError, OperationalError):
        db.session.rollback()
        raise ClaimError(
            "This listing was just reserved by another claimant. Please select another listing.",
            409,
            current_status="RESERVED",
        )
    except ClaimError:
        db.session.rollback()
        raise
    except Exception:
        db.session.rollback()
        raise


def cancel_claim(*, user: User, claim_id: int) -> Claim:
    """Release an active reservation hold and reopen listing if collection deadline remains."""
    now = utc_now()
    claim = db.session.execute(
        select(Claim).where(Claim.claim_id == claim_id).with_for_update()
    ).scalar_one_or_none()
    if claim is None:
        raise ClaimError("Claim not found.", 404)

    listing = db.session.execute(
        select(FoodListing)
        .where(FoodListing.listing_id == claim.listing_id)
        .with_for_update()
    ).scalar_one_or_none()

    is_owner = claim.claimant_id == user.user_id
    is_donor = listing is not None and listing.donor_id == user.user_id
    if not (is_owner or is_donor or user.role == "ADMIN"):
        raise ClaimError("You are not authorized to cancel this claim.", 403)

    if claim.status != "ACTIVE_HOLD":
        raise ClaimError(f"Cannot cancel claim in status {claim.status}.", 409)

    claim.status = "CANCELLED"
    claim.cancelled_at = now
    claim.sync_active_lock()

    # Cancel any attached open/assigned volunteer tasks
    open_tasks = VolunteerTask.query.filter(
        VolunteerTask.claim_id == claim.claim_id,
        VolunteerTask.status.in_(["OPEN", "ASSIGNED"]),
    ).all()
    for task in open_tasks:
        old_t = task.status
        task.status = "CANCELLED"
        record_audit(
            actor_id=user.user_id,
            entity_type="VOLUNTEER_TASK",
            entity_id=task.task_id,
            action="CANCELLED_BY_CLAIM_CANCEL",
            old_status=old_t,
            new_status="CANCELLED",
        )
        if task.volunteer_id:
            create_notification(
                user_id=task.volunteer_id,
                event_type="VOLUNTEER_UPDATE",
                title="Handoff Task Cancelled",
                message="The associated food claim was cancelled.",
                related_entity_type="TASK",
                related_entity_id=task.task_id,
            )

    if listing is not None and listing.status == "RESERVED":
        listing.status = "AVAILABLE" if listing.collection_deadline > now else "EXPIRED"

    record_audit(
        actor_id=user.user_id,
        entity_type="CLAIM",
        entity_id=claim.claim_id,
        action="CLAIM_CANCELLED",
        old_status="ACTIVE_HOLD",
        new_status="CANCELLED",
    )

    if listing is not None:
        notify_target = listing.donor_id if is_owner else claim.claimant_id
        create_notification(
            user_id=notify_target,
            event_type="CLAIM_CANCELLED",
            title="Reservation Cancelled",
            message=f"Reservation for {listing.title} was cancelled.",
            related_entity_type="LISTING",
            related_entity_id=listing.listing_id,
        )

    db.session.commit()
    return claim


def verify_pickup_otp(*, user: User, claim_id: int, pickup_otp: str) -> Claim:
    """
    Step 1 of Dual-OTP Handshake: Volunteer, Recipient/NGO, or Donor verifies the
    donor's Pickup OTP at the doorstep to mark food as picked up.
    """
    now = utc_now()
    claim = db.session.execute(
        select(Claim).where(Claim.claim_id == claim_id).with_for_update()
    ).scalar_one_or_none()
    if claim is None:
        raise ClaimError("Claim not found.", 404)
    if claim.status != "ACTIVE_HOLD":
        raise ClaimError(f"Claim is not active (status: {claim.status}).", 409)

    listing = db.session.get(FoodListing, claim.listing_id)
    assigned_task = (
        VolunteerTask.query.filter(
            VolunteerTask.claim_id == claim.claim_id,
            VolunteerTask.status.in_(["ASSIGNED", "PICKED_UP"]),
        )
        .order_by(VolunteerTask.created_at.desc())
        .first()
    )

    is_allowed = (
        user.role == "ADMIN"
        or claim.claimant_id == user.user_id
        or (listing is not None and listing.donor_id == user.user_id)
        or (assigned_task is not None and assigned_task.volunteer_id == user.user_id)
    )
    if not is_allowed:
        raise ClaimError("You are not authorized to verify pickup for this claim.", 403)

    submitted = (pickup_otp or "").strip().upper()
    if not submitted or submitted != claim.pickup_code.upper():
        raise ClaimError("Invalid Pickup OTP. Please confirm the 6-digit code shown to the donor.", 400)

    claim.pickup_verified_at = now
    if assigned_task and assigned_task.status == "ASSIGNED":
        assigned_task.status = "PICKED_UP"
        assigned_task.picked_up_at = now

    record_audit(
        actor_id=user.user_id,
        entity_type="CLAIM",
        entity_id=claim.claim_id,
        action="PICKUP_OTP_VERIFIED",
        old_status="ACTIVE_HOLD",
        new_status="ACTIVE_HOLD",
    )
    if listing:
        create_notification(
            user_id=claim.claimant_id,
            event_type="VOLUNTEER_UPDATE",
            title="Pickup Verified via OTP",
            message=f"{listing.title} has been collected from the donor and is on the way.",
            related_entity_type="CLAIM",
            related_entity_id=claim.claim_id,
        )
    db.session.commit()
    return claim


def complete_claim(
    *,
    user: User,
    claim_id: int,
    pickup_code: str | None = None,
    delivery_otp: str | None = None,
    delivery_photo_url: str | None = None,
) -> tuple[Claim, DonationRecord]:
    """
    Step 2 of Dual-OTP Handshake: Confirm delivery using Delivery OTP (or donor pickup_code)
    plus optional drop-off photo proof, and persist an immutable DonationRecord (FR-IMP-001/002).
    """
    now = utc_now()
    claim = db.session.execute(
        select(Claim).where(Claim.claim_id == claim_id).with_for_update()
    ).scalar_one_or_none()
    if claim is None:
        raise ClaimError("Claim not found.", 404)

    listing = db.session.execute(
        select(FoodListing)
        .where(FoodListing.listing_id == claim.listing_id)
        .with_for_update()
    ).scalar_one_or_none()
    if listing is None:
        raise ClaimError("Associated listing not found.", 404)

    assigned_task = (
        VolunteerTask.query.filter(
            VolunteerTask.claim_id == claim.claim_id,
            VolunteerTask.status.in_(["ASSIGNED", "PICKED_UP", "DELIVERED"]),
        )
        .order_by(VolunteerTask.created_at.desc())
        .first()
    )

    is_donor = listing.donor_id == user.user_id
    is_claimant = claim.claimant_id == user.user_id
    is_assigned_volunteer = (
        assigned_task is not None and assigned_task.volunteer_id == user.user_id
    )
    if not (is_donor or is_claimant or is_assigned_volunteer or user.role == "ADMIN"):
        raise ClaimError("Only the donor, recipient, assigned volunteer, or admin can complete handoff.", 403)

    if claim.status != "ACTIVE_HOLD":
        raise ClaimError(f"Claim is already in status {claim.status}.", 409)

    if delivery_otp is not None and delivery_otp.strip():
        expected = (claim.delivery_otp or claim.pickup_code).upper()
        if delivery_otp.strip().upper() != expected:
            raise ClaimError("Invalid Delivery OTP. Please verify the code with the recipient/shelter.", 400)
    elif pickup_code is not None and pickup_code.strip():
        if pickup_code.strip().upper() != claim.pickup_code.upper():
            raise ClaimError("Invalid pickup verification code.", 400)

    if delivery_photo_url:
        claim.delivery_photo_url = delivery_photo_url.strip()[:255]
    if claim.pickup_verified_at is None:
        claim.pickup_verified_at = now

    claim.status = "COMPLETED"
    claim.completed_at = now
    claim.sync_active_lock()
    listing.status = "COMPLETED"

    if assigned_task and assigned_task.status != "DELIVERED":
        assigned_task.status = "DELIVERED"
        assigned_task.delivered_at = now

    kg_per_serving = current_app.config.get("KG_PER_SERVING", 0.4)
    rule_version = current_app.config.get("CONVERSION_RULE_VERSION", "v1.0-0.4kg")
    meals_rescued = int(listing.estimated_servings)
    waste_diverted_kg = round(meals_rescued * kg_per_serving, 2)

    record = DonationRecord(
        listing_id=listing.listing_id,
        claim_id=claim.claim_id,
        donor_id=listing.donor_id,
        recipient_id=claim.claimant_id,
        volunteer_id=assigned_task.volunteer_id if assigned_task else None,
        quantity_value=listing.quantity_value,
        quantity_unit=listing.quantity_unit,
        meals_rescued=meals_rescued,
        estimated_waste_diverted_kg=waste_diverted_kg,
        conversion_rule_version=rule_version,
        completed_at=now,
    )
    db.session.add(record)

    record_audit(
        actor_id=user.user_id,
        entity_type="CLAIM",
        entity_id=claim.claim_id,
        action="DONATION_COMPLETED",
        old_status="ACTIVE_HOLD",
        new_status="COMPLETED",
        details={"meals_rescued": meals_rescued, "waste_diverted_kg": waste_diverted_kg},
    )

    for target_user_id in {listing.donor_id, claim.claimant_id}:
        create_notification(
            user_id=target_user_id,
            event_type="DONATION_COMPLETED",
            title="Donation Completed",
            message=(
                f"Handoff completed for {listing.title} (~{meals_rescued} meals rescued). "
                f"Thank you for reducing food waste!"
            ),
            related_entity_type="DONATION",
            related_entity_id=listing.listing_id,
        )

    db.session.commit()
    return claim, record
