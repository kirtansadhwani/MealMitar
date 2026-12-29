from sqlalchemy import BigInteger, Integer
from app.extensions import db
from app.utils.time_utils import isoformat_utc, utc_now

BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class DonationRecord(db.Model):
    __tablename__ = "donation_records"

    donation_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    listing_id = db.Column(
        BigIntPK,
        db.ForeignKey("food_listings.listing_id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )
    claim_id = db.Column(
        BigIntPK,
        db.ForeignKey("claims.claim_id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )
    donor_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    recipient_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    volunteer_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    quantity_value = db.Column(db.Numeric(8, 2), nullable=False)
    quantity_unit = db.Column(
        db.Enum("SERVINGS", "KG", "PACKS", "TRAYS", name="donation_unit_enum"),
        nullable=False,
    )
    meals_rescued = db.Column(db.Integer, nullable=False)
    estimated_waste_diverted_kg = db.Column(db.Numeric(8, 2), nullable=False)
    conversion_rule_version = db.Column(db.String(25), nullable=False, default="v1.0-0.4kg")
    completed_at = db.Column(db.DateTime, nullable=False, default=utc_now, index=True)

    listing = db.relationship("FoodListing")
    donor = db.relationship("User", foreign_keys=[donor_id])
    recipient = db.relationship("User", foreign_keys=[recipient_id])
    volunteer = db.relationship("User", foreign_keys=[volunteer_id])

    def to_dict(self) -> dict:
        return {
            "donation_id": self.donation_id,
            "listing_id": self.listing_id,
            "claim_id": self.claim_id,
            "listing_title": self.listing.title if self.listing else None,
            "category_name": (
                self.listing.category.name if self.listing and self.listing.category else None
            ),
            "donor_id": self.donor_id,
            "donor_name": (
                self.donor.donor_profile.business_name
                if self.donor and self.donor.donor_profile and self.donor.donor_profile.business_name
                else (self.donor.full_name if self.donor else None)
            ),
            "recipient_id": self.recipient_id,
            "recipient_name": (
                self.recipient.ngo_organization.organization_name
                if self.recipient and self.recipient.ngo_organization
                else (self.recipient.full_name if self.recipient else None)
            ),
            "volunteer_id": self.volunteer_id,
            "volunteer_name": self.volunteer.full_name if self.volunteer else None,
            "quantity_value": float(self.quantity_value),
            "quantity_unit": self.quantity_unit,
            "meals_rescued": self.meals_rescued,
            "estimated_waste_diverted_kg": float(self.estimated_waste_diverted_kg),
            "conversion_rule_version": self.conversion_rule_version,
            "completed_at": isoformat_utc(self.completed_at),
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    notification_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    user_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    event_type = db.Column(
        db.Enum(
            "NEW_NEARBY_LISTING",
            "CLAIM_CONFIRMED",
            "CLAIM_EXPIRED",
            "CLAIM_CANCELLED",
            "DONATION_COMPLETED",
            "VOLUNTEER_ASSIGNED",
            "VOLUNTEER_UPDATE",
            "NGO_APPROVED",
            "NGO_REJECTED",
            "LISTING_MODERATED",
            name="notification_event_enum",
        ),
        nullable=False,
    )
    title = db.Column(db.String(120), nullable=False)
    message = db.Column(db.String(500), nullable=False)
    related_entity_type = db.Column(
        db.Enum("LISTING", "CLAIM", "TASK", "NGO", "DONATION", name="notif_entity_enum"),
        nullable=True,
    )
    related_entity_id = db.Column(BigIntPK, nullable=True)
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    user = db.relationship("User", back_populates="notifications")

    __table_args__ = (
        db.Index("idx_notif_user_unread", "user_id", "is_read", "created_at"),
    )

    def to_dict(self) -> dict:
        return {
            "notification_id": self.notification_id,
            "user_id": self.user_id,
            "event_type": self.event_type,
            "title": self.title,
            "message": self.message,
            "related_entity_type": self.related_entity_type,
            "related_entity_id": self.related_entity_id,
            "is_read": bool(self.is_read),
            "created_at": isoformat_utc(self.created_at),
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    log_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    actor_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    entity_type = db.Column(
        db.Enum("LISTING", "CLAIM", "VOLUNTEER_TASK", "NGO_ORG", "USER", name="audit_entity_enum"),
        nullable=False,
    )
    entity_id = db.Column(BigIntPK, nullable=False)
    action = db.Column(db.String(60), nullable=False)
    old_status = db.Column(db.String(40), nullable=True)
    new_status = db.Column(db.String(40), nullable=True)
    details = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    __table_args__ = (
        db.Index("idx_audit_entity", "entity_type", "entity_id", "created_at"),
    )
