from flask import Blueprint, jsonify
from app.middleware.rbac import get_current_user, roles_required
from app.models import DonationRecord
from app.services.impact_service import get_impact_summary

impact_bp = Blueprint("impact", __name__, url_prefix="/api/v1/impact")


@impact_bp.route("/summary", methods=["GET"])
def impact_summary():
    """Platform impact metrics using transparent documented conversion rules (FR-IMP-004..006)."""
    return jsonify(get_impact_summary()), 200


@impact_bp.route("/history", methods=["GET"])
@roles_required()
def donation_history():
    """Role-scoped completed donation history (FR-IMP-001..003)."""
    user = get_current_user()
    query = DonationRecord.query

    if user.role == "DONOR":
        query = query.filter_by(donor_id=user.user_id)
    elif user.role in ("RECIPIENT", "NGO"):
        query = query.filter_by(recipient_id=user.user_id)
    elif user.role == "VOLUNTEER":
        query = query.filter_by(volunteer_id=user.user_id)
    # ADMIN sees all records

    records = query.order_by(DonationRecord.completed_at.desc()).limit(100).all()
    total_meals = sum(r.meals_rescued for r in records)
    total_kg = round(sum(float(r.estimated_waste_diverted_kg) for r in records), 2)

    return (
        jsonify(
            {
                "records": [r.to_dict() for r in records],
                "personal_totals": {
                    "completed_donations": len(records),
                    "meals_rescued": total_meals,
                    "estimated_waste_diverted_kg": total_kg,
                },
            }
        ),
        200,
    )
