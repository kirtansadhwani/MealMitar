from flask import Blueprint, jsonify, request
from app.extensions import db
from app.models import (
    DonorProfile,
    NewsletterSubscriber,
    NgoOrganization,
    PartnerApplication,
    User,
    VolunteerApplication,
)
from app.utils.validators import validate_email, validate_phone

community_bp = Blueprint("community", __name__, url_prefix="/api/v1/community")

VALID_PARTNER_TYPES = {
    "RESTAURANT",
    "BAKERY",
    "EVENT_HALL",
    "RELIGIOUS_KITCHEN",
    "NGO_SHELTER",
    "INSTITUTION",
}
VALID_FREQUENCIES = {"ONE_TIME", "RECURRING"}
VALID_VEHICLES = {"BIKE", "CAR", "ON_FOOT"}


@community_bp.route("/partners", methods=["GET"])
def list_verified_partners():
    """Return approved NGOs and active commercial donors in Hyderabad."""
    verified_ngos = (
        NgoOrganization.query.filter_by(verification_status="APPROVED")
        .order_by(NgoOrganization.created_at.desc())
        .all()
    )
    commercial_donors = (
        DonorProfile.query.join(User, DonorProfile.user_id == User.user_id)
        .filter(
            DonorProfile.donor_type == "COMMERCIAL",
            User.account_status == "ACTIVE",
        )
        .all()
    )
    return (
        jsonify(
            {
                "verified_ngos": [
                    {
                        "org_id": org.org_id,
                        "name": org.organization_name,
                        "type": org.organization_type,
                        "service_area": org.service_area,
                        "intake_capacity_servings": org.intake_capacity_servings,
                        "badge": "Admin Verified NGO",
                    }
                    for org in verified_ngos
                ],
                "commercial_donors": [
                    {
                        "user_id": d.user_id,
                        "name": d.business_name or (d.user.full_name if d.user else "Partner"),
                        "address": d.business_address or (d.user.default_address if d.user else "Hyderabad"),
                        "badge": "Active Commercial Donor",
                    }
                    for d in commercial_donors
                ],
            }
        ),
        200,
    )


@community_bp.route("/partners", methods=["POST"])
def submit_partner_application():
    data = request.get_json(silent=True) or {}
    org_name = (data.get("organization_name") or "").strip()
    partner_type = (data.get("partner_type") or "RESTAURANT").strip().upper()
    frequency = (data.get("frequency") or "RECURRING").strip().upper()
    address = (data.get("hyderabad_address") or "").strip()
    contact_name = (data.get("contact_name") or "").strip()
    contact_phone = (data.get("contact_phone") or "").strip()

    errors = {}
    if len(org_name) < 2:
        errors["organization_name"] = "Organization or business name is required."
    if partner_type not in VALID_PARTNER_TYPES:
        errors["partner_type"] = "Select a valid partner type."
    if frequency not in VALID_FREQUENCIES:
        errors["frequency"] = "Frequency must be ONE_TIME or RECURRING."
    if len(address) < 4:
        errors["hyderabad_address"] = "Hyderabad pickup/service address is required."
    if len(contact_name) < 2:
        errors["contact_name"] = "Contact person name is required."
    if not validate_phone(contact_phone):
        errors["contact_phone"] = "A valid phone/WhatsApp number is required."

    try:
        capacity = max(1, min(int(data.get("avg_surplus_capacity") or 25), 5000))
    except (TypeError, ValueError):
        capacity = 25

    if errors:
        return jsonify({"error": "Please check the partner form fields.", "fields": errors}), 422

    app_record = PartnerApplication(
        organization_name=org_name,
        partner_type=partner_type,
        frequency=frequency,
        hyderabad_address=address,
        contact_name=contact_name,
        contact_phone=contact_phone,
        avg_surplus_capacity=capacity,
        notes=(data.get("notes") or "").strip() or None,
    )
    db.session.add(app_record)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Partner onboarding request received! Our Hyderabad coordination team will follow up shortly.",
                "application": app_record.to_dict(),
            }
        ),
        201,
    )


@community_bp.route("/volunteers", methods=["POST"])
def submit_volunteer_application():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    phone = (data.get("phone") or "").strip()
    zone = (data.get("hyderabad_zone") or "").strip()
    vehicle = (data.get("vehicle_type") or "BIKE").strip().upper()
    availability = (data.get("availability") or "").strip()

    errors = {}
    if len(full_name) < 2:
        errors["full_name"] = "Full name is required."
    if not validate_phone(phone):
        errors["phone"] = "A valid Phone/WhatsApp number is required."
    if len(zone) < 2:
        errors["hyderabad_zone"] = "Please select your Hyderabad area/zone."
    if vehicle not in VALID_VEHICLES:
        errors["vehicle_type"] = "Vehicle type must be BIKE, CAR, or ON_FOOT."
    if len(availability) < 2:
        errors["availability"] = "Please select your preferred availability."

    if errors:
        return jsonify({"error": "Please complete all required fields.", "fields": errors}), 422

    record = VolunteerApplication(
        full_name=full_name,
        phone=phone,
        hyderabad_zone=zone,
        vehicle_type=vehicle,
        availability=availability,
        notes=(data.get("notes") or "").strip() or None,
    )
    db.session.add(record)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Thank you for signing up as a MealMitar community volunteer!",
                "application": record.to_dict(),
            }
        ),
        201,
    )


@community_bp.route("/newsletter", methods=["POST"])
def subscribe_newsletter():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not validate_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 422

    existing = NewsletterSubscriber.query.filter_by(email=email).first()
    if existing:
        return jsonify({"message": "You are already subscribed to MealMitar Hyderabad updates."}), 200

    db.session.add(NewsletterSubscriber(email=email))
    db.session.commit()
    return jsonify({"message": "Subscribed! We'll keep you updated on MealMitar milestones."}), 201
