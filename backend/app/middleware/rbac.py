from functools import wraps
from flask import jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from app.extensions import db
from app.models import User


def get_current_user() -> User | None:
    identity = get_jwt_identity()
    if identity is None:
        return None
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


def roles_required(*allowed_roles: str):
    """Enforce JWT authentication, active account status, and role membership (FR-ACC-005)."""
    allowed = {role.upper() for role in allowed_roles}

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = get_current_user()
            if user is None:
                return jsonify({"error": "Authentication required."}), 401
            if user.account_status != "ACTIVE":
                return (
                    jsonify(
                        {
                            "error": "Your account is not active. Please contact an administrator."
                        }
                    ),
                    403,
                )
            if allowed and user.role not in allowed:
                return (
                    jsonify(
                        {
                            "error": "You do not have permission to perform this action."
                        }
                    ),
                    403,
                )
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def verified_ngo_required(fn):
    """Ensure the authenticated user is an administrator-verified NGO (FR-ADM-005)."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user = get_current_user()
        if user is None or user.account_status != "ACTIVE":
            return jsonify({"error": "Authentication required."}), 401
        if not user.is_verified_ngo:
            return (
                jsonify(
                    {
                        "error": "This action requires an administrator-verified NGO account."
                    }
                ),
                403,
            )
        return fn(*args, **kwargs)

    return wrapper
