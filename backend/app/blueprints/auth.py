from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)

from app.extensions import bcrypt, db
from app.middleware.rbac import get_current_user, roles_required
from app.models import DonorProfile, JwtBlocklist, NgoOrganization, User
from app.utils.validators import validate_coordinates, validate_email, validate_phone

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")

SELF_REGISTRABLE_ROLES = {"DONOR", "RECIPIENT", "NGO", "VOLUNTEER"}


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    phone = (data.get("phone") or "").strip()
    role = (data.get("role") or "").strip().upper()

    errors = {}
    if len(full_name) < 2:
        errors["full_name"] = "Full name must be at least 2 characters."
    if not validate_email(email):
        errors["email"] = "A valid email address is required."
    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters long."
    if not validate_phone(phone):
        errors["phone"] = "A valid phone number is required."
    if role not in SELF_REGISTRABLE_ROLES:
        errors["role"] = f"Role must be one of: {', '.join(sorted(SELF_REGISTRABLE_ROLES))}."

    # Optional default location
    default_lat = data.get("default_lat")
    default_lng = data.get("default_lng")
    coords = None
    if default_lat is not None or default_lng is not None:
        coords = validate_coordinates(default_lat, default_lng)
        if coords is None:
            errors["location"] = "Latitude and longitude must be valid coordinates."

    if role == "NGO":
        if not (data.get("organization_name") or "").strip():
            errors["organization_name"] = "Organization name is required for NGO registration."
        if not (data.get("registration_number") or "").strip():
            errors["registration_number"] = "Registration number is required for NGO registration."

    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 422

    if User.query.filter_by(email=email).first() is not None:
        return jsonify({"error": "An account with this email already exists."}), 409

    password_hash = bcrypt.generate_password_hash(password).decode("utf-8")

    try:
        intake_capacity = int(data.get("intake_capacity") or (50 if role == "NGO" else 5))
    except (TypeError, ValueError):
        intake_capacity = 50 if role == "NGO" else 5
    intake_capacity = max(1, min(intake_capacity, 2000))

    user = User(
        full_name=full_name,
        email=email,
        password_hash=password_hash,
        phone=phone,
        role=role,
        default_address=(data.get("default_address") or "").strip() or None,
        default_lat=coords[0] if coords else None,
        default_lng=coords[1] if coords else None,
        intake_capacity=intake_capacity,
    )
    db.session.add(user)
    db.session.flush()

    if role == "DONOR":
        donor_type = (data.get("donor_type") or "INDIVIDUAL").strip().upper()
        if donor_type not in ("INDIVIDUAL", "COMMERCIAL"):
            donor_type = "INDIVIDUAL"
        profile = DonorProfile(
            user_id=user.user_id,
            donor_type=donor_type,
            business_name=(data.get("business_name") or "").strip() or None,
            business_address=(data.get("business_address") or "").strip() or None,
        )
        db.session.add(profile)
    elif role == "NGO":
        org_type = (data.get("organization_type") or "NGO").strip().upper()
        if org_type not in ("NGO", "CHARITY", "SHELTER", "ORPHANAGE", "SOUP_KITCHEN"):
            org_type = "NGO"
        org = NgoOrganization(
            user_id=user.user_id,
            organization_name=(data.get("organization_name") or "").strip(),
            registration_number=(data.get("registration_number") or "").strip(),
            organization_type=org_type,
            intake_capacity_servings=intake_capacity,
            service_area=(data.get("service_area") or "Hyderabad, Sindh").strip(),
            verification_status="PENDING",
        )
        db.session.add(org)

    db.session.commit()

    additional_claims = {"role": user.role}
    access_token = create_access_token(
        identity=str(user.user_id), additional_claims=additional_claims
    )
    refresh_token = create_refresh_token(
        identity=str(user.user_id), additional_claims=additional_claims
    )

    return (
        jsonify(
            {
                "message": "Account registered successfully.",
                "access_token": access_token,
                "refresh_token": refresh_token,
                "user": user.to_dict(include_private=True),
            }
        ),
        201,
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Invalid email or password."}), 401

    user = User.query.filter_by(email=email).first()
    # Non-sensitive generic error message (FR-ACC-007)
    if user is None or not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    if user.account_status != "ACTIVE":
        return (
            jsonify(
                {"error": "This account is currently inactive. Contact an administrator."}
            ),
            403,
        )

    additional_claims = {"role": user.role}
    access_token = create_access_token(
        identity=str(user.user_id), additional_claims=additional_claims
    )
    refresh_token = create_refresh_token(
        identity=str(user.user_id), additional_claims=additional_claims
    )

    return (
        jsonify(
            {
                "access_token": access_token,
                "refresh_token": refresh_token,
                "user": user.to_dict(include_private=True),
            }
        ),
        200,
    )


@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if user is None or user.account_status != "ACTIVE":
        return jsonify({"error": "Authentication required."}), 401

    new_access_token = create_access_token(
        identity=str(user.user_id), additional_claims={"role": user.role}
    )
    return jsonify({"access_token": new_access_token}), 200


@auth_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout():
    jwt_payload = get_jwt()
    jti = jwt_payload["jti"]
    user_id = int(get_jwt_identity())
    exp_ts = jwt_payload.get("exp")
    expires_at = (
        datetime.fromtimestamp(exp_ts, tz=timezone.utc).replace(tzinfo=None)
        if exp_ts
        else datetime.now(timezone.utc).replace(tzinfo=None)
    )

    if JwtBlocklist.query.filter_by(jti=jti).first() is None:
        db.session.add(JwtBlocklist(jti=jti, user_id=user_id, expires_at=expires_at))
        db.session.commit()

    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.route("/me", methods=["GET"])
@roles_required()
def get_me():
    user = get_current_user()
    return jsonify({"user": user.to_dict(include_private=True)}), 200


@auth_bp.route("/profile", methods=["PATCH"])
@roles_required()
def update_profile():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    if "full_name" in data:
        name = (data.get("full_name") or "").strip()
        if len(name) < 2:
            return jsonify({"error": "Full name must be at least 2 characters."}), 422
        user.full_name = name

    if "phone" in data:
        phone = (data.get("phone") or "").strip()
        if not validate_phone(phone):
            return jsonify({"error": "A valid phone number is required."}), 422
        user.phone = phone

    if "default_address" in data:
        user.default_address = (data.get("default_address") or "").strip() or None

    if "default_lat" in data or "default_lng" in data:
        coords = validate_coordinates(data.get("default_lat"), data.get("default_lng"))
        if coords is None:
            return jsonify({"error": "Valid latitude and longitude are required."}), 422
        user.default_lat, user.default_lng = coords

    if "intake_capacity" in data:
        try:
            cap = max(1, min(int(data["intake_capacity"]), 2000))
        except (TypeError, ValueError):
            return jsonify({"error": "Intake capacity must be a positive integer."}), 422
        user.intake_capacity = cap
        if user.ngo_organization:
            user.ngo_organization.intake_capacity_servings = cap

    db.session.commit()
    return jsonify({"message": "Profile updated.", "user": user.to_dict(include_private=True)}), 200
