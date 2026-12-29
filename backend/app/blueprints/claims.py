import os
import uuid
from flask import Blueprint, current_app, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename
from app.middleware.rbac import get_current_user, roles_required
from app.models import Claim, FoodListing
from app.services.claim_service import (
    ClaimError,
    cancel_claim,
    complete_claim,
    create_atomic_claim,
    verify_pickup_otp,
)
from app.services.ttl_service import sync_expired_states
from app.utils.validators import validate_coordinates

claims_bp = Blueprint("claims", __name__, url_prefix="/api/v1/claims")
ALLOWED_PROOF_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}


@claims_bp.route("", methods=["POST"])
@roles_required("RECIPIENT", "NGO")
def create_claim_route():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    listing_id = data.get("listing_id")
    if not isinstance(listing_id, int):
        try:
            listing_id = int(listing_id)
        except (TypeError, ValueError):
            return jsonify({"error": "A valid listing_id is required."}), 400

    needs_volunteer = bool(data.get("needs_volunteer", False))
    dropoff_lat = dropoff_lng = None
    if data.get("dropoff_lat") is not None or data.get("dropoff_lng") is not None:
        coords = validate_coordinates(data.get("dropoff_lat"), data.get("dropoff_lng"))
        if coords is None:
            return jsonify({"error": "Invalid drop-off coordinates."}), 422
        dropoff_lat, dropoff_lng = coords

    try:
        claim = create_atomic_claim(
            claimant=user,
            listing_id=listing_id,
            needs_volunteer=needs_volunteer,
            dropoff_address=data.get("dropoff_address"),
            dropoff_lat=dropoff_lat,
            dropoff_lng=dropoff_lng,
            handoff_notes=data.get("handoff_notes"),
        )
    except ClaimError as exc:
        body = {"error": exc.message}
        if exc.current_status:
            body["current_status"] = exc.current_status
        return jsonify(body), exc.status_code

    return (
        jsonify(
            {
                "message": "Food listing reserved successfully.",
                "claim": claim.to_dict(include_private=True),
            }
        ),
        201,
    )


@claims_bp.route("/mine", methods=["GET"])
@roles_required("RECIPIENT", "NGO", "DONOR")
def list_my_claims():
    sync_expired_states()
    user = get_current_user()

    if user.role == "DONOR":
        claims = (
            Claim.query.join(FoodListing, Claim.listing_id == FoodListing.listing_id)
            .filter(FoodListing.donor_id == user.user_id)
            .order_by(Claim.claimed_at.desc())
            .all()
        )
    else:
        claims = (
            Claim.query.filter_by(claimant_id=user.user_id)
            .order_by(Claim.claimed_at.desc())
            .all()
        )

    return jsonify({"claims": [c.to_dict(include_private=True) for c in claims]}), 200


@claims_bp.route("/<int:claim_id>/cancel", methods=["POST"])
@roles_required("RECIPIENT", "NGO", "DONOR", "ADMIN")
def cancel_claim_route(claim_id: int):
    user = get_current_user()
    try:
        claim = cancel_claim(user=user, claim_id=claim_id)
    except ClaimError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    return (
        jsonify(
            {
                "message": "Reservation cancelled.",
                "claim": claim.to_dict(include_private=True),
            }
        ),
        200,
    )


@claims_bp.route("/<int:claim_id>/verify-pickup", methods=["POST"])
@roles_required("DONOR", "RECIPIENT", "NGO", "VOLUNTEER", "ADMIN")
def verify_pickup_route(claim_id: int):
    """Step 1 Dual-OTP handshake: verify donor Pickup OTP at doorstep."""
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    otp = data.get("pickup_otp") or data.get("pickup_code") or ""
    try:
        claim = verify_pickup_otp(user=user, claim_id=claim_id, pickup_otp=otp)
    except ClaimError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    return (
        jsonify(
            {
                "message": "Pickup OTP verified! Food marked as picked up.",
                "claim": claim.to_dict(include_private=True),
            }
        ),
        200,
    )


@claims_bp.route("/upload-proof", methods=["POST"])
@roles_required("VOLUNTEER", "DONOR", "RECIPIENT", "NGO", "ADMIN")
def upload_delivery_proof():
    """Upload optional drop-off photo proof for Step 2 delivery confirmation."""
    if "photo" not in request.files:
        return jsonify({"error": "No proof photo provided."}), 400
    photo = request.files["photo"]
    if not photo or not photo.filename or "." not in photo.filename:
        return jsonify({"error": "Invalid photo file."}), 400
    ext = photo.filename.rsplit(".", 1)[1].lower()
    if ext not in ALLOWED_PROOF_EXTENSIONS:
        return jsonify({"error": "Allowed formats: PNG, JPG, JPEG, WEBP."}), 422

    proofs_dir = os.path.join(os.path.dirname(current_app.config["UPLOAD_FOLDER"]), "delivery_proofs")
    os.makedirs(proofs_dir, exist_ok=True)
    safe_name = f"proof_{uuid.uuid4().hex}_{secure_filename(photo.filename)}"
    photo.save(os.path.join(proofs_dir, safe_name))
    return jsonify({"delivery_photo_url": f"/api/v1/claims/proofs/{safe_name}"}), 201


@claims_bp.route("/proofs/<path:filename>", methods=["GET"])
def serve_delivery_proof(filename: str):
    proofs_dir = os.path.join(os.path.dirname(current_app.config["UPLOAD_FOLDER"]), "delivery_proofs")
    return send_from_directory(proofs_dir, filename)


@claims_bp.route("/<int:claim_id>/complete", methods=["POST"])
@roles_required("DONOR", "RECIPIENT", "NGO", "VOLUNTEER", "ADMIN")
def complete_claim_route(claim_id: int):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    pickup_code = data.get("pickup_code")
    delivery_otp = data.get("delivery_otp")
    delivery_photo_url = data.get("delivery_photo_url")

    try:
        claim, record = complete_claim(
            user=user,
            claim_id=claim_id,
            pickup_code=pickup_code,
            delivery_otp=delivery_otp,
            delivery_photo_url=delivery_photo_url,
        )
    except ClaimError as exc:
        return jsonify({"error": exc.message}), exc.status_code

    return (
        jsonify(
            {
                "message": "Delivery confirmed and recorded in MealMitar impact metrics!",
                "claim": claim.to_dict(include_private=True),
                "donation_record": record.to_dict(),
            }
        ),
        200,
    )
