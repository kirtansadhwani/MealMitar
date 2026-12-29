from collections import defaultdict
from flask import current_app
from sqlalchemy import func
from app.extensions import db
from app.models import (
    DonationRecord,
    DonorProfile,
    FoodCategory,
    FoodListing,
    NgoOrganization,
    User,
)


def get_impact_summary() -> dict:
    """
    Platform-level impact analytics strictly compliant with FR-IMP-004..006:
    Reports recorded completed donations, meals rescued, and estimated waste
    diverted (kg) using the documented v1.0-0.4kg factor. Omits unvalidated CH4 claims.
    """
    totals = db.session.query(
        func.count(DonationRecord.donation_id),
        func.coalesce(func.sum(DonationRecord.meals_rescued), 0),
        func.coalesce(func.sum(DonationRecord.estimated_waste_diverted_kg), 0),
    ).one()

    total_donations = int(totals[0] or 0)
    total_meals_rescued = int(totals[1] or 0)
    total_waste_diverted_kg = round(float(totals[2] or 0), 2)

    active_listings = FoodListing.query.filter_by(status="AVAILABLE").count()
    verified_ngos = NgoOrganization.query.filter_by(verification_status="APPROVED").count()
    pending_ngos = NgoOrganization.query.filter_by(verification_status="PENDING").count()
    total_users = User.query.filter_by(account_status="ACTIVE").count()
    active_donors = User.query.filter_by(role="DONOR", account_status="ACTIVE").count()
    active_volunteers = User.query.filter_by(role="VOLUNTEER", account_status="ACTIVE").count()
    founding_partners = DonorProfile.query.filter_by(is_founding_partner=True).count()
    verified_partners = founding_partners if founding_partners > 0 else active_donors
    active_partners = verified_partners + verified_ngos + active_volunteers

    # Breakdown by food category
    category_rows = (
        db.session.query(
            FoodCategory.name,
            func.count(DonationRecord.donation_id),
            func.coalesce(func.sum(DonationRecord.meals_rescued), 0),
            func.coalesce(func.sum(DonationRecord.estimated_waste_diverted_kg), 0),
        )
        .join(FoodListing, FoodListing.category_id == FoodCategory.category_id)
        .join(DonationRecord, DonationRecord.listing_id == FoodListing.listing_id)
        .group_by(FoodCategory.name)
        .all()
    )
    by_category = [
        {
            "category": row[0],
            "donations": int(row[1]),
            "meals_rescued": int(row[2]),
            "waste_diverted_kg": round(float(row[3]), 2),
        }
        for row in category_rows
    ]

    # Daily trend from completed records (portable across MySQL & SQLite)
    records = DonationRecord.query.order_by(DonationRecord.completed_at.asc()).all()
    trend_map = defaultdict(lambda: {"donations": 0, "meals_rescued": 0, "waste_diverted_kg": 0.0})
    for rec in records:
        day_key = rec.completed_at.strftime("%Y-%m-%d")
        trend_map[day_key]["donations"] += 1
        trend_map[day_key]["meals_rescued"] += int(rec.meals_rescued)
        trend_map[day_key]["waste_diverted_kg"] = round(
            trend_map[day_key]["waste_diverted_kg"] + float(rec.estimated_waste_diverted_kg),
            2,
        )

    daily_trend = [{"date": day, **vals} for day, vals in sorted(trend_map.items())[-14:]]

    return {
        "total_donations": total_donations,
        "total_meals_rescued": total_meals_rescued,
        "total_waste_diverted_kg": total_waste_diverted_kg,
        "active_listings": active_listings,
        "verified_ngos": verified_ngos,
        "pending_ngos": pending_ngos,
        "active_users": total_users,
        "active_donors": active_donors,
        "active_volunteers": active_volunteers,
        "verified_partners": verified_partners,
        "active_partners": active_partners,
        "by_category": by_category,
        "daily_trend": daily_trend,
        "methodology": {
            "conversion_rule_version": current_app.config.get(
                "CONVERSION_RULE_VERSION", "v1.0-0.4kg"
            ),
            "kg_per_serving": current_app.config.get("KG_PER_SERVING", 0.4),
            "note": (
                "Estimated food waste diverted is calculated from completed donations using "
                "a standardized 0.4 kg per rescued serving factor (FAO/UNEP reference). "
                "Unvalidated greenhouse-gas / methane figures are intentionally omitted per SRS FR-IMP-006."
            ),
        },
    }
