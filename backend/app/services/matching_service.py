import math
from flask import current_app
from app.models import FoodListing, User
from app.utils.time_utils import utc_now

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in kilometers using the Haversine formula (FR-MAT-003)."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_KM * c


def compute_priority_score(
    *,
    distance_km: float,
    radius_km: float,
    remaining_minutes: float,
    estimated_servings: int,
    intake_capacity: int,
) -> float:
    """
    Priority matching score (0-100) combining SRS FR-MAT-005 factors:
      - 45% Proximity (closer to user -> higher score)
      - 35% Perishability Urgency (sooner deadline -> higher score; <= 60 min peaks)
      - 20% Recipient Intake Capacity Fit (alignment between servings & intake capacity)
    """
    # 1. Proximity (0..1)
    effective_radius = max(radius_km, 0.5)
    proximity_norm = max(0.0, 1.0 - (distance_km / effective_radius))

    # 2. Perishability / Urgency (0..1): decays across a 6-hour (360 min) window
    urgency_window_min = 360.0
    clamped_remaining = max(0.0, min(remaining_minutes, urgency_window_min))
    urgency_norm = 1.0 - (clamped_remaining / urgency_window_min)

    # 3. Intake Capacity Fit (0..1)
    cap = max(1, intake_capacity)
    servings = max(1, estimated_servings)
    if servings <= cap:
        # Higher utilization of capacity without exceeding it scores higher
        capacity_norm = 0.5 + 0.5 * (servings / cap)
    else:
        # Exceeds ideal capacity -> gently penalize
        capacity_norm = max(0.1, cap / servings)

    score = 100.0 * (
        0.45 * proximity_norm + 0.35 * urgency_norm + 0.20 * capacity_norm
    )
    return round(score, 1)


def discover_listings(
    *,
    user: User,
    lat: float | None,
    lng: float | None,
    radius_km: float | None = None,
    category_id: int | None = None,
    sort_by: str = "priority",
) -> list[dict]:
    """Return claimable, proximity-filtered, priority-scored listings (FR-MAT-001..008)."""
    now = utc_now()
    default_radius = current_app.config.get("DEFAULT_SEARCH_RADIUS_KM", 5.0)
    max_radius = current_app.config.get("MAX_SEARCH_RADIUS_KM", 25.0)
    effective_radius = min(max(float(radius_km or default_radius), 0.5), max_radius)

    query = FoodListing.query.filter(
        FoodListing.status == "AVAILABLE",
        FoodListing.collection_deadline > now,
    )
    if category_id:
        query = query.filter(FoodListing.category_id == category_id)

    # Bounding-box SQL pre-filter when coordinates are provided (NFR-PERF-004)
    has_location = lat is not None and lng is not None
    if has_location:
        lat_delta = effective_radius / 111.0
        cos_lat = max(0.01, abs(math.cos(math.radians(lat))))
        lng_delta = effective_radius / (111.320 * cos_lat)
        query = query.filter(
            FoodListing.pickup_lat.between(lat - lat_delta, lat + lat_delta),
            FoodListing.pickup_lng.between(lng - lng_delta, lng + lng_delta),
        )

    listings = query.all()
    intake_capacity = user.effective_intake_capacity
    results = []

    for listing in listings:
        dist_km = None
        if has_location:
            dist_km = haversine_km(
                lat, lng, float(listing.pickup_lat), float(listing.pickup_lng)
            )
            if dist_km > effective_radius:
                continue

        remaining_min = max(
            0.0, (listing.collection_deadline - now).total_seconds() / 60.0
        )
        priority = compute_priority_score(
            distance_km=dist_km if dist_km is not None else effective_radius * 0.5,
            radius_km=effective_radius,
            remaining_minutes=remaining_min,
            estimated_servings=listing.estimated_servings,
            intake_capacity=intake_capacity,
        )

        # Indicate eligibility clearly so UI can inform unverified NGOs / individual users
        can_claim = True
        eligibility_reason = None
        if listing.is_bulk and not user.is_verified_ngo:
            can_claim = False
            eligibility_reason = (
                "Bulk listing: requires an administrator-verified NGO account."
            )

        payload = listing.to_dict(
            include_private=False,
            distance_km=dist_km,
            priority_score=priority,
        )
        payload["can_claim"] = can_claim
        payload["eligibility_reason"] = eligibility_reason
        results.append(payload)

    if sort_by == "distance" and has_location:
        results.sort(key=lambda item: (item["distance_km"], -item["priority_score"]))
    elif sort_by == "deadline":
        results.sort(key=lambda item: item["remaining_seconds"])
    else:
        results.sort(
            key=lambda item: (
                -item["priority_score"],
                item.get("distance_km") if item.get("distance_km") is not None else 9999.0,
            )
        )
    return results
