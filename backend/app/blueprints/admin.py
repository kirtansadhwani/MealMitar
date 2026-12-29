from flask import Blueprint, jsonify, request
from app.extensions import db
from app.middleware.rbac import get_current_user, roles_required
from app.models import (
    AuditLog,
    Claim,
    FoodListing,
    NgoOrganization,
    User,
)
from app.services.audit_service import record_audit
from app.services.notification_service import create_notification
from app.services.ttl_service import sync_expired_states
from app.utils.time_utils import isoformat_utc, utc_now

admin_bp = Blueprint("admin", __name__, url_prefix="/api/v1/admin")


@admin_bp.route("/ngos", methods=["GET"])
@roles_required("ADMIN")
def list_ngos():
    status_filter = (request.args.get("status") or "").strip().upper()
    query = NgoOrganization.query
    if status_filter in ("PENDING", "APPROVED", "REJECTED"):
        query = query.filter_by(verification_status=status_filter)
    orgs = query.order_by(NgoOrganization.created_at.desc()).all()

    items = []
    for org in orgs:
        payload = org.to_dict(include_documents=True)
        if org.user:
            payload["contact_name"] = org.user.full_name
            payload["contact_email"] = org.user.email
            payload["contact_phone"] = org.user.phone
        items.append(payload)

    return jsonify({"ngos": items}), 200


@admin_bp.route("/ngos/<int:org_id>/verify", methods=["PATCH"])
@roles_required("ADMIN")
def verify_ngo(org_id: int):
    admin_user = get_current_user()
    org = db.session.get(NgoOrganization, org_id)
    if org is None:
        return jsonify({"error": "NGO organization not found."}), 404

    data = request.get_json(silent=True) or {}
    decision = (data.get("decision") or "").strip().upper()
    reason = (data.get("rejection_reason") or "").strip() or None

    if decision not in ("APPROVED", "REJECTED"):
        return jsonify({"error": "Decision must be 'APPROVED' or 'REJECTED'."}), 422
    if decision == "REJECTED" and not reason:
        return jsonify({"error": "A rejection reason is required when rejecting an NGO."}), 422

    old_status = org.verification_status
    org.verification_status = decision
    org.reviewed_by = admin_user.user_id
    org.reviewed_at = utc_now()
    org.rejection_reason = reason if decision == "REJECTED" else None

    record_audit(
        actor_id=admin_user.user_id,
        entity_type="NGO_ORG",
        entity_id=org.org_id,
        action=f"NGO_{decision}",
        old_status=old_status,
        new_status=decision,
        details={"rejection_reason": reason},
    )

    if decision == "APPROVED":
        create_notification(
            user_id=org.user_id,
            event_type="NGO_APPROVED",
            title="NGO Verification Approved",
            message=(
                f"{org.organization_name} has been verified! Bulk-claim permissions "
                f"are now enabled for your account."
            ),
            related_entity_type="NGO",
            related_entity_id=org.org_id,
        )
    else:
        create_notification(
            user_id=org.user_id,
            event_type="NGO_REJECTED",
            title="NGO Verification Requires Attention",
            message=f"Your verification request was rejected: {reason}",
            related_entity_type="NGO",
            related_entity_id=org.org_id,
        )

    db.session.commit()
    return (
        jsonify(
            {
                "message": f"NGO verification status updated to {decision}.",
                "organization": org.to_dict(include_documents=True),
            }
        ),
        200,
    )


@admin_bp.route("/listings", methods=["GET"])
@roles_required("ADMIN")
def list_all_listings():
    sync_expired_states()
    status_filter = (request.args.get("status") or "").strip().upper()
    query = FoodListing.query
    if status_filter:
        query = query.filter_by(status=status_filter)
    listings = query.order_by(FoodListing.created_at.desc()).limit(100).all()
    return (
        jsonify({"listings": [item.to_dict(include_private=True) for item in listings]}),
        200,
    )


@admin_bp.route("/listings/<int:listing_id>/moderate", methods=["PATCH"])
@roles_required("ADMIN")
def moderate_listing(listing_id: int):
    admin_user = get_current_user()
    listing = db.session.get(FoodListing, listing_id)
    if listing is None:
        return jsonify({"error": "Listing not found."}), 404

    data = request.get_json(silent=True) or {}
    action = (data.get("action") or "REMOVE").strip().upper()
    note = (data.get("reason") or "Removed by administrator moderation.").strip()

    old_status = listing.status
    if action == "REMOVE":
        listing.status = "MODERATED_REMOVED"
        listing.moderation_note = note
        # Release any active hold on a moderated listing
        active_claim = Claim.query.filter_by(
            listing_id=listing.listing_id, status="ACTIVE_HOLD"
        ).first()
        if active_claim:
            active_claim.status = "CANCELLED"
            active_claim.cancelled_at = utc_now()
            active_claim.sync_active_lock()
            create_notification(
                user_id=active_claim.claimant_id,
                event_type="LISTING_MODERATED",
                title="Reserved Listing Removed",
                message=f"The listing '{listing.title}' was removed by moderation: {note}",
                related_entity_type="LISTING",
                related_entity_id=listing.listing_id,
            )
    elif action == "RESTORE":
        if listing.collection_deadline <= utc_now():
            return jsonify({"error": "Cannot restore an expired listing."}), 409
        listing.status = "AVAILABLE"
        listing.moderation_note = None
    else:
        return jsonify({"error": "Action must be 'REMOVE' or 'RESTORE'."}), 422

    record_audit(
        actor_id=admin_user.user_id,
        entity_type="LISTING",
        entity_id=listing.listing_id,
        action=f"ADMIN_MODERATION_{action}",
        old_status=old_status,
        new_status=listing.status,
        details={"note": note},
    )
    create_notification(
        user_id=listing.donor_id,
        event_type="LISTING_MODERATED",
        title="Listing Moderation Update",
        message=f"Your listing '{listing.title}' status was set to {listing.status}: {note}",
        related_entity_type="LISTING",
        related_entity_id=listing.listing_id,
    )
    db.session.commit()
    return (
        jsonify(
            {
                "message": f"Listing moderation action '{action}' applied.",
                "listing": listing.to_dict(include_private=True),
            }
        ),
        200,
    )


@admin_bp.route("/users", methods=["GET"])
@roles_required("ADMIN")
def list_users():
    role_filter = (request.args.get("role") or "").strip().upper()
    query = User.query
    if role_filter:
        query = query.filter_by(role=role_filter)
    users = query.order_by(User.created_at.desc()).limit(200).all()
    return jsonify({"users": [u.to_dict(include_private=True) for u in users]}), 200


@admin_bp.route("/users/<int:user_id>/status", methods=["PATCH"])
@roles_required("ADMIN")
def update_user_status(user_id: int):
    admin_user = get_current_user()
    target = db.session.get(User, user_id)
    if target is None:
        return jsonify({"error": "User not found."}), 404
    if target.user_id == admin_user.user_id:
        return jsonify({"error": "You cannot suspend your own administrator account."}), 400

    data = request.get_json(silent=True) or {}
    new_status = (data.get("account_status") or "").strip().upper()
    if new_status not in ("ACTIVE", "SUSPENDED", "DEACTIVATED"):
        return jsonify({"error": "Invalid account status."}), 422

    old_status = target.account_status
    target.account_status = new_status
    record_audit(
        actor_id=admin_user.user_id,
        entity_type="USER",
        entity_id=target.user_id,
        action="USER_STATUS_CHANGED",
        old_status=old_status,
        new_status=new_status,
    )
    db.session.commit()
    return (
        jsonify(
            {
                "message": f"User status updated to {new_status}.",
                "user": target.to_dict(include_private=True),
            }
        ),
        200,
    )


@admin_bp.route("/audit-logs", methods=["GET"])
@roles_required("ADMIN")
def list_audit_logs():
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(100).all()
    return (
        jsonify(
            {
                "logs": [
                    {
                        "log_id": log.log_id,
                        "actor_id": log.actor_id,
                        "entity_type": log.entity_type,
                        "entity_id": log.entity_id,
                        "action": log.action,
                        "old_status": log.old_status,
                        "new_status": log.new_status,
                        "details": log.details,
                        "created_at": isoformat_utc(log.created_at),
                    }
                    for log in logs
                ]
            }
        ),
        200,
    )
