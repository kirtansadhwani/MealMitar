from app.extensions import db
from app.models import Claim, FoodListing, User, VolunteerTask
from app.services.audit_service import record_audit
from app.services.notification_service import create_notification
from app.utils.time_utils import utc_now


def sync_expired_states() -> dict:
    """
    Dual-mode TTL enforcement (called lazily before reads/claims AND by APScheduler):
      1. Expire AVAILABLE listings past collection_deadline (FR-LST-008).
      2. Release ACTIVE_HOLD claims past hold_expires_at (FR-CLM-007), increment no-show flag,
         cancel open/assigned volunteer tasks, and reopen listing ONLY if collection_deadline
         has not passed (FR-CLM-008, BR-007).
    """
    now = utc_now()
    expired_listings_count = 0
    released_claims_count = 0

    # 1. Expire timed-out reservation holds
    stale_claims = Claim.query.filter(
        Claim.status == "ACTIVE_HOLD",
        Claim.hold_expires_at <= now,
    ).all()

    for claim in stale_claims:
        old_claim_status = claim.status
        claim.status = "EXPIRED"
        claim.sync_active_lock()
        released_claims_count += 1

        claimant = db.session.get(User, claim.claimant_id)
        if claimant is not None:
            claimant.no_show_count = (claimant.no_show_count or 0) + 1

        record_audit(
            actor_id=None,
            entity_type="CLAIM",
            entity_id=claim.claim_id,
            action="HOLD_EXPIRED",
            old_status=old_claim_status,
            new_status="EXPIRED",
        )

        # Cancel any unfinished volunteer task attached to the expired hold
        open_tasks = VolunteerTask.query.filter(
            VolunteerTask.claim_id == claim.claim_id,
            VolunteerTask.status.in_(["OPEN", "ASSIGNED"]),
        ).all()
        for task in open_tasks:
            old_task_status = task.status
            task.status = "CANCELLED"
            record_audit(
                actor_id=None,
                entity_type="VOLUNTEER_TASK",
                entity_id=task.task_id,
                action="CANCELLED_BY_CLAIM_EXPIRY",
                old_status=old_task_status,
                new_status="CANCELLED",
            )
            if task.volunteer_id:
                create_notification(
                    user_id=task.volunteer_id,
                    event_type="VOLUNTEER_UPDATE",
                    title="Pickup Task Cancelled",
                    message="The reservation hold for your assigned handoff task expired.",
                    related_entity_type="TASK",
                    related_entity_id=task.task_id,
                )

        listing = db.session.get(FoodListing, claim.listing_id)
        if listing is not None and listing.status == "RESERVED":
            old_listing_status = listing.status
            if listing.collection_deadline > now:
                listing.status = "AVAILABLE"
                reopen_msg = "Your listing was reopened because the claim hold timed out."
            else:
                listing.status = "EXPIRED"
                reopen_msg = "Your listing expired after the claim hold timed out past deadline."
                expired_listings_count += 1

            record_audit(
                actor_id=None,
                entity_type="LISTING",
                entity_id=listing.listing_id,
                action="HOLD_RELEASED",
                old_status=old_listing_status,
                new_status=listing.status,
            )
            create_notification(
                user_id=listing.donor_id,
                event_type="CLAIM_EXPIRED",
                title="Reservation Hold Expired",
                message=f"{listing.title}: {reopen_msg}",
                related_entity_type="LISTING",
                related_entity_id=listing.listing_id,
            )

        create_notification(
            user_id=claim.claimant_id,
            event_type="CLAIM_EXPIRED",
            title="Reservation Hold Timed Out",
            message=(
                f"Your reservation hold for {listing.title if listing else 'a listing'} "
                f"expired before pickup confirmation."
            ),
            related_entity_type="CLAIM",
            related_entity_id=claim.claim_id,
        )

    # 2. Expire AVAILABLE listings past their donor-defined collection_deadline
    overdue_listings = FoodListing.query.filter(
        FoodListing.status == "AVAILABLE",
        FoodListing.collection_deadline <= now,
    ).all()

    for listing in overdue_listings:
        listing.status = "EXPIRED"
        expired_listings_count += 1
        record_audit(
            actor_id=None,
            entity_type="LISTING",
            entity_id=listing.listing_id,
            action="LISTING_EXPIRED",
            old_status="AVAILABLE",
            new_status="EXPIRED",
        )

    if released_claims_count or expired_listings_count:
        db.session.commit()

    return {
        "released_claims": released_claims_count,
        "expired_listings": expired_listings_count,
    }
