from flask import current_app
from app.extensions import db
from app.models import FoodListing, Notification, User
from app.services.matching_service import haversine_km


def create_notification(
    *,
    user_id: int,
    event_type: str,
    title: str,
    message: str,
    related_entity_type: str | None = None,
    related_entity_id: int | None = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        event_type=event_type,
        title=title[:120],
        message=message[:500],
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    db.session.add(notif)
    return notif


def broadcast_nearby_listing_alerts(listing: FoodListing) -> int:
    """Create in-app availability alerts for nearby eligible recipients/NGOs (FR-NOT-001/002)."""
    radius_km = current_app.config.get("NEARBY_ALERT_RADIUS_KM", 5.0)
    candidates = (
        User.query.filter(
            User.role.in_(["RECIPIENT", "NGO"]),
            User.account_status == "ACTIVE",
            User.default_lat.isnot(None),
            User.default_lng.isnot(None),
        ).all()
    )

    count = 0
    for user in candidates:
        # Only notify verified NGOs for bulk listings
        if listing.is_bulk and not user.is_verified_ngo:
            continue
        dist = haversine_km(
            float(user.default_lat),
            float(user.default_lng),
            float(listing.pickup_lat),
            float(listing.pickup_lng),
        )
        if dist <= radius_km:
            create_notification(
                user_id=user.user_id,
                event_type="NEW_NEARBY_LISTING",
                title=f"Nearby Surplus Food ({dist:.1f} km away)",
                message=(
                    f"{listing.title} ({listing.estimated_servings} est. servings) "
                    f"was posted near {listing.pickup_address}."
                ),
                related_entity_type="LISTING",
                related_entity_id=listing.listing_id,
            )
            count += 1
    return count
