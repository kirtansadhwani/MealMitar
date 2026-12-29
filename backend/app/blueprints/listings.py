import os
import uuid
from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename
from app.extensions import db
from app.middleware.rbac import get_current_user, roles_required
from app.models import Claim, FoodCategory, FoodListing, VolunteerTask
from app.services.audit_service import record_audit
from app.services.matching_service import discover_listings, haversine_km
from app.services.notification_service import broadcast_nearby_listing_alerts
from app.services.ttl_service import sync_expired_states
from app.utils.time_utils import parse_iso_utc, utc_now
from app.utils.validators import estimate_servings, validate_coordinates

listings_bp = Blueprint("listings", __name__, url_prefix="/api/v1")

VALID_UNITS = {"SERVINGS", "KG", "PACKS", "TRAYS"}
VALID_SCHEDULE_TYPES = {"INSTANT", "RECURRING"}
VALID_DIETARY_TYPES = {"VEG", "NON_VEG", "MIXED"}
ALLOWED_PHOTO_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}
VALID_CONDITIONS = {
    "FRESHLY_COOKED",
    "PACKAGED_SEALED",
    "BAKERY_DAY_OLD",
    "REFRIGERATED",
    "RAW_PRODUCE",
}


@listings_bp.route("/categories", methods=["GET"])
def get_categories():
    categories = FoodCategory.query.order_by(FoodCategory.name.asc()).all()
    return jsonify({"categories": [c.to_dict() for c in categories]}), 200


@listings_bp.route("/listings/public", methods=["GET"])
def public_rescue_feed():
    """Public read-only preview of active Hyderabad listings (private donor contact masked per NFR-SEC-007)."""
    sync_expired_states()
    now = utc_now()
    lat = request.args.get("lat", type=float) or current_app.config.get("DEFAULT_CITY_LAT", 25.3960)
    lng = request.args.get("lng", type=float) or current_app.config.get("DEFAULT_CITY_LNG", 68.3578)
    category_id = request.args.get("category_id", type=int)
    schedule_type = (request.args.get("schedule_type") or "").strip().upper()
    dietary_type = (request.args.get("dietary_type") or "").strip().upper()

    query = FoodListing.query.filter(
        FoodListing.status == "AVAILABLE",
        FoodListing.collection_deadline > now,
    )
    if category_id:
        query = query.filter(FoodListing.category_id == category_id)
    if schedule_type in VALID_SCHEDULE_TYPES:
        query = query.filter(FoodListing.schedule_type == schedule_type)
    if dietary_type in VALID_DIETARY_TYPES:
        query = query.filter(FoodListing.dietary_type == dietary_type)

    rows = query.order_by(FoodListing.collection_deadline.asc()).limit(24).all()
    items = []
    for item in rows:
        dist = haversine_km(lat, lng, float(item.pickup_lat), float(item.pickup_lng))
        items.append(item.to_dict(include_private=False, distance_km=dist))
    return jsonify({"listings": items}), 200


@listings_bp.route("/listings/upload-photo", methods=["POST"])
@roles_required("DONOR")
def upload_listing_photo():
    """Allow authenticated donors to attach a food photo to a surplus listing."""
    if "photo" not in request.files:
        return jsonify({"error": "No photo file provided."}), 400
    photo = request.files["photo"]
    if not photo or not photo.filename or "." not in photo.filename:
        return jsonify({"error": "Invalid photo file."}), 400
    ext = photo.filename.rsplit(".", 1)[1].lower()
    if ext not in ALLOWED_PHOTO_EXTENSIONS:
        return jsonify({"error": "Allowed photo formats: PNG, JPG, JPEG, WEBP."}), 422

    photos_dir = os.path.join(os.path.dirname(current_app.config["UPLOAD_FOLDER"]), "listing_photos")
    os.makedirs(photos_dir, exist_ok=True)
    safe_name = f"food_{uuid.uuid4().hex}_{secure_filename(photo.filename)}"
    photo.save(os.path.join(photos_dir, safe_name))
    return jsonify({"image_url": f"/api/v1/listings/photos/{safe_name}"}), 201


@listings_bp.route("/listings/photos/<path:filename>", methods=["GET"])
def serve_listing_photo(filename: str):
    photos_dir = os.path.join(os.path.dirname(current_app.config["UPLOAD_FOLDER"]), "listing_photos")
    return send_from_directory(photos_dir, filename)


@listings_bp.route("/listings", methods=["POST"])
@roles_required("DONOR")
def create_listing():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    now = utc_now()

    errors = {}
    title = (data.get("title") or "").strip()
    if len(title) < 3:
        errors["title"] = "Listing title must be at least 3 characters."

    category_id = data.get("category_id")
    category = db.session.get(FoodCategory, category_id) if category_id else None
    if category is None:
        errors["category_id"] = "A valid food category is required."

    try:
        quantity_value = float(data.get("quantity_value"))
        if quantity_value <= 0:
            raise ValueError()
    except (TypeError, ValueError):
        quantity_value = 0.0
        errors["quantity_value"] = "Quantity must be greater than zero."

    quantity_unit = (data.get("quantity_unit") or "SERVINGS").strip().upper()
    if quantity_unit not in VALID_UNITS:
        errors["quantity_unit"] = f"Unit must be one of: {', '.join(sorted(VALID_UNITS))}."

    food_condition = (data.get("food_condition") or "FRESHLY_COOKED").strip().upper()
    if food_condition not in VALID_CONDITIONS:
        errors["food_condition"] = "Invalid food condition value."

    schedule_type = (data.get("schedule_type") or "INSTANT").strip().upper()
    if schedule_type not in VALID_SCHEDULE_TYPES:
        errors["schedule_type"] = "Schedule type must be INSTANT or RECURRING."

    dietary_type = (data.get("dietary_type") or "MIXED").strip().upper()
    if dietary_type not in VALID_DIETARY_TYPES:
        dietary_type = "MIXED"

    image_url = (data.get("image_url") or "").strip() or None

    recurrence_pattern = (data.get("recurrence_pattern") or "").strip() or None
    if schedule_type == "RECURRING" and not recurrence_pattern:
        errors["recurrence_pattern"] = (
            "Please specify a recurring schedule window (e.g., Every Friday · 2:00 PM)."
        )

    pickup_address = (data.get("pickup_address") or "").strip()
    if len(pickup_address) < 4:
        errors["pickup_address"] = "Pickup address is required."

    coords = validate_coordinates(data.get("pickup_lat"), data.get("pickup_lng"))
    if coords is None:
        errors["location"] = "Valid pickup latitude and longitude are required."

    collection_deadline = None
    try:
        collection_deadline = parse_iso_utc(data.get("collection_deadline"))
        if collection_deadline <= now:
            errors["collection_deadline"] = "Collection deadline must be in the future."
    except (ValueError, TypeError):
        errors["collection_deadline"] = "A valid ISO-8601 collection deadline is required."

    prepared_at = None
    if data.get("prepared_at"):
        try:
            prepared_at = parse_iso_utc(data["prepared_at"])
        except (ValueError, TypeError):
            errors["prepared_at"] = "Prepared time must be a valid ISO-8601 timestamp."

    if not data.get("safety_declaration_accepted", True):
        errors["safety_declaration_accepted"] = (
            "You must confirm the donor accuracy and food handling declaration."
        )

    if errors:
        return jsonify({"error": "Listing validation failed.", "fields": errors}), 422

    est_servings = data.get("estimated_servings")
    if est_servings is not None:
        try:
            est_servings = max(1, int(est_servings))
        except (TypeError, ValueError):
            est_servings = estimate_servings(quantity_value, quantity_unit)
    else:
        est_servings = estimate_servings(quantity_value, quantity_unit)

    bulk_threshold = current_app.config.get("BULK_SERVINGS_THRESHOLD", 20)
    is_bulk = bool(data.get("is_bulk", False)) or (est_servings >= bulk_threshold)

    listing = FoodListing(
        donor_id=user.user_id,
        category_id=category.category_id,
        title=title,
        description=(data.get("description") or "").strip() or None,
        quantity_value=quantity_value,
        quantity_unit=quantity_unit,
        estimated_servings=est_servings,
        is_bulk=is_bulk,
        dietary_type=dietary_type,
        image_url=image_url,
        schedule_type=schedule_type,
        recurrence_pattern=recurrence_pattern if schedule_type == "RECURRING" else None,
        food_condition=food_condition,
        prepared_at=prepared_at,
        pickup_address=pickup_address,
        pickup_lat=coords[0],
        pickup_lng=coords[1],
        pickup_instructions=(data.get("pickup_instructions") or "").strip() or None,
        collection_deadline=collection_deadline,
        status="AVAILABLE",
    )
    db.session.add(listing)
    db.session.flush()

    record_audit(
        actor_id=user.user_id,
        entity_type="LISTING",
        entity_id=listing.listing_id,
        action="LISTING_CREATED",
        old_status=None,
        new_status="AVAILABLE",
        details={"estimated_servings": est_servings, "is_bulk": is_bulk},
    )

    alerts_sent = broadcast_nearby_listing_alerts(listing)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Surplus food listing published successfully.",
                "listing": listing.to_dict(include_private=True),
                "nearby_alerts_created": alerts_sent,
            }
        ),
        201,
    )


@listings_bp.route("/listings/mine", methods=["GET"])
@roles_required("DONOR")
def get_my_listings():
    sync_expired_states()
    user = get_current_user()
    listings = (
        FoodListing.query.filter_by(donor_id=user.user_id)
        .order_by(FoodListing.created_at.desc())
        .all()
    )
    output = []
    for item in listings:
        payload = item.to_dict(include_private=True)
        active_claim = Claim.query.filter_by(
            listing_id=item.listing_id, status="ACTIVE_HOLD"
        ).first()
        if active_claim:
            payload["active_claim"] = {
                "claim_id": active_claim.claim_id,
                "claimant_name": (
                    active_claim.claimant.ngo_organization.organization_name
                    if active_claim.claimant and active_claim.claimant.ngo_organization
                    else active_claim.claimant.full_name
                ),
                "claimant_phone": active_claim.claimant.phone,
                "pickup_code": active_claim.pickup_code,
                "hold_expires_at": active_claim.to_dict()["hold_expires_at"],
                "needs_volunteer": bool(active_claim.needs_volunteer),
            }
        output.append(payload)
    return jsonify({"listings": output}), 200


@listings_bp.route("/listings/discover", methods=["GET"])
@roles_required("RECIPIENT", "NGO", "ADMIN")
def discover():
    sync_expired_states()
    user = get_current_user()

    lat_arg = request.args.get("lat")
    lng_arg = request.args.get("lng")
    lat = lng = None
    if lat_arg is not None and lng_arg is not None:
        coords = validate_coordinates(lat_arg, lng_arg)
        if coords is None:
            return jsonify({"error": "Invalid search coordinates provided."}), 400
        lat, lng = coords
    elif user.default_lat is not None and user.default_lng is not None:
        lat, lng = float(user.default_lat), float(user.default_lng)

    radius_km = request.args.get("radius_km", type=float)
    category_id = request.args.get("category_id", type=int)
    sort_by = (request.args.get("sort") or "priority").strip().lower()

    results = discover_listings(
        user=user,
        lat=lat,
        lng=lng,
        radius_km=radius_km,
        category_id=category_id,
        sort_by=sort_by,
    )
    return (
        jsonify(
            {
                "listings": results,
                "search_center": (
                    {"lat": lat, "lng": lng}
                    if lat is not None and lng is not None
                    else None
                ),
                "radius_km": radius_km or current_app.config.get("DEFAULT_SEARCH_RADIUS_KM", 5.0),
                "location_verified": lat is not None and lng is not None,
            }
        ),
        200,
    )


@listings_bp.route("/listings/<int:listing_id>", methods=["GET"])
@roles_required()
def get_listing_detail(listing_id: int):
    sync_expired_states()
    user = get_current_user()
    listing = db.session.get(FoodListing, listing_id)
    if listing is None:
        return jsonify({"error": "Listing not found."}), 404

    # Privacy check (NFR-SEC-007): only disclose donor phone & pickup_instructions
    # to the donor, admin, active claimant, or assigned volunteer.
    include_private = user.role == "ADMIN" or listing.donor_id == user.user_id
    if not include_private:
        active_claim = Claim.query.filter_by(
            listing_id=listing.listing_id, claimant_id=user.user_id, status="ACTIVE_HOLD"
        ).first()
        if active_claim:
            include_private = True
    if not include_private and user.role == "VOLUNTEER":
        assigned = (
            VolunteerTask.query.join(Claim, VolunteerTask.claim_id == Claim.claim_id)
            .filter(
                Claim.listing_id == listing.listing_id,
                VolunteerTask.volunteer_id == user.user_id,
                VolunteerTask.status.in_(["ASSIGNED", "PICKED_UP"]),
            )
            .first()
        )
        if assigned:
            include_private = True

    return jsonify({"listing": listing.to_dict(include_private=include_private)}), 200


@listings_bp.route("/listings/<int:listing_id>", methods=["PATCH"])
@roles_required("DONOR")
def update_listing(listing_id: int):
    sync_expired_states()
    user = get_current_user()
    listing = db.session.get(FoodListing, listing_id)
    if listing is None:
        return jsonify({"error": "Listing not found."}), 404
    if listing.donor_id != user.user_id:
        return jsonify({"error": "You can only edit your own listings."}), 403
    if listing.status != "AVAILABLE":
        return (
            jsonify(
                {
                    "error": f"Listing cannot be edited while in status '{listing.status}' (FR-LST-006)."
                }
            ),
            409,
        )

    data = request.get_json(silent=True) or {}
    now = utc_now()

    if "title" in data:
        title = (data.get("title") or "").strip()
        if len(title) < 3:
            return jsonify({"error": "Title must be at least 3 characters."}), 422
        listing.title = title

    if "description" in data:
        listing.description = (data.get("description") or "").strip() or None

    if "category_id" in data:
        cat = db.session.get(FoodCategory, data["category_id"])
        if cat is None:
            return jsonify({"error": "Invalid food category."}), 422
        listing.category_id = cat.category_id

    if "quantity_value" in data:
        try:
            qty = float(data["quantity_value"])
            if qty <= 0:
                raise ValueError()
        except (TypeError, ValueError):
            return jsonify({"error": "Quantity must be greater than zero."}), 422
        listing.quantity_value = qty

    if "quantity_unit" in data:
        unit = (data.get("quantity_unit") or "").strip().upper()
        if unit not in VALID_UNITS:
            return jsonify({"error": "Invalid quantity unit."}), 422
        listing.quantity_unit = unit

    if "quantity_value" in data or "quantity_unit" in data or "estimated_servings" in data:
        if "estimated_servings" in data and data["estimated_servings"] is not None:
            listing.estimated_servings = max(1, int(data["estimated_servings"]))
        else:
            listing.estimated_servings = estimate_servings(
                float(listing.quantity_value), listing.quantity_unit
            )
        bulk_threshold = current_app.config.get("BULK_SERVINGS_THRESHOLD", 20)
        listing.is_bulk = bool(data.get("is_bulk", False)) or (
            listing.estimated_servings >= bulk_threshold
        )

    if "food_condition" in data:
        cond = (data.get("food_condition") or "").strip().upper()
        if cond not in VALID_CONDITIONS:
            return jsonify({"error": "Invalid food condition."}), 422
        listing.food_condition = cond

    if "schedule_type" in data:
        st = (data.get("schedule_type") or "INSTANT").strip().upper()
        if st not in VALID_SCHEDULE_TYPES:
            return jsonify({"error": "Invalid schedule type."}), 422
        listing.schedule_type = st
        if st == "INSTANT":
            listing.recurrence_pattern = None

    if "recurrence_pattern" in data:
        rp = (data.get("recurrence_pattern") or "").strip() or None
        if listing.schedule_type == "RECURRING" and not rp:
            return jsonify({"error": "Recurrence pattern is required for recurring schedules."}), 422
        listing.recurrence_pattern = rp if listing.schedule_type == "RECURRING" else None

    if "pickup_address" in data:
        addr = (data.get("pickup_address") or "").strip()
        if len(addr) < 4:
            return jsonify({"error": "Pickup address is required."}), 422
        listing.pickup_address = addr

    if "pickup_lat" in data or "pickup_lng" in data:
        coords = validate_coordinates(data.get("pickup_lat"), data.get("pickup_lng"))
        if coords is None:
            return jsonify({"error": "Valid pickup coordinates are required."}), 422
        listing.pickup_lat, listing.pickup_lng = coords

    if "pickup_instructions" in data:
        listing.pickup_instructions = (data.get("pickup_instructions") or "").strip() or None

    if "collection_deadline" in data:
        try:
            dl = parse_iso_utc(data["collection_deadline"])
        except (ValueError, TypeError):
            return jsonify({"error": "Invalid ISO-8601 collection deadline."}), 422
        if dl <= now:
            return jsonify({"error": "Collection deadline must be in the future."}), 422
        listing.collection_deadline = dl

    record_audit(
        actor_id=user.user_id,
        entity_type="LISTING",
        entity_id=listing.listing_id,
        action="LISTING_UPDATED",
        old_status="AVAILABLE",
        new_status="AVAILABLE",
    )
    db.session.commit()
    return (
        jsonify(
            {
                "message": "Listing updated.",
                "listing": listing.to_dict(include_private=True),
            }
        ),
        200,
    )


@listings_bp.route("/listings/<int:listing_id>", methods=["DELETE"])
@roles_required("DONOR")
def remove_listing(listing_id: int):
    sync_expired_states()
    user = get_current_user()
    listing = db.session.get(FoodListing, listing_id)
    if listing is None:
        return jsonify({"error": "Listing not found."}), 404
    if listing.donor_id != user.user_id:
        return jsonify({"error": "You can only remove your own listings."}), 403
    if listing.status not in ("AVAILABLE", "EXPIRED"):
        return (
            jsonify(
                {
                    "error": f"Listing cannot be removed while in status '{listing.status}'."
                }
            ),
            409,
        )

    old_status = listing.status
    listing.status = "REMOVED"
    record_audit(
        actor_id=user.user_id,
        entity_type="LISTING",
        entity_id=listing.listing_id,
        action="LISTING_REMOVED_BY_DONOR",
        old_status=old_status,
        new_status="REMOVED",
    )
    db.session.commit()
    return jsonify({"message": "Listing removed from active discovery."}), 200
