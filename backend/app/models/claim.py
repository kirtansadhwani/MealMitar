from sqlalchemy import BigInteger, Integer
from app.extensions import db
from app.utils.time_utils import isoformat_utc, utc_now

BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class Claim(db.Model):
    __tablename__ = "claims"

    claim_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    listing_id = db.Column(
        BigIntPK,
        db.ForeignKey("food_listings.listing_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    claimant_id = db.Column(
        BigIntPK,
        db.ForeignKey("users.user_id", ondelete="RESTRICT"),
        nullable=False,
    )
    needs_volunteer = db.Column(db.Boolean, nullable=False, default=False)
    status = db.Column(
        db.Enum(
            "ACTIVE_HOLD",
            "COMPLETED",
            "EXPIRED",
            "CANCELLED",
            "NO_SHOW",
            name="claim_status_enum",
        ),
        nullable=False,
        default="ACTIVE_HOLD",
    )
    hold_expires_at = db.Column(db.DateTime, nullable=False)
    pickup_code = db.Column(db.String(6), nullable=False)
    delivery_otp = db.Column(db.String(6), nullable=True)
    pickup_verified_at = db.Column(db.DateTime, nullable=True)
    delivery_photo_url = db.Column(db.String(255), nullable=True)
    claimed_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    completed_at = db.Column(db.DateTime, nullable=True)
    cancelled_at = db.Column(db.DateTime, nullable=True)

    # DB-level single-active-claim safeguard (NULL when not ACTIVE_HOLD; unique when active)
    active_listing_lock = db.Column(BigIntPK, nullable=True, unique=True)

    listing = db.relationship("FoodListing", back_populates="claims")
    claimant = db.relationship("User", back_populates="claims")
    volunteer_tasks = db.relationship("VolunteerTask", back_populates="claim", lazy="dynamic")

    __table_args__ = (
        db.Index("idx_claims_status_expires", "status", "hold_expires_at"),
        db.Index("idx_claims_claimant_status", "claimant_id", "status"),
    )

    def sync_active_lock(self):
        """Maintain single-active-claim lock column in sync with status."""
        self.active_listing_lock = self.listing_id if self.status == "ACTIVE_HOLD" else None

    def to_dict(self, include_private: bool = True) -> dict:
        hold_remaining_seconds = (
            max(0, int((self.hold_expires_at - utc_now()).total_seconds()))
            if self.status == "ACTIVE_HOLD"
            else 0
        )
        latest_task = (
            self.volunteer_tasks.order_by(VolunteerTask.created_at.desc()).first()
        )
        data = {
            "claim_id": self.claim_id,
            "listing_id": self.listing_id,
            "claimant_id": self.claimant_id,
            "claimant_name": (
                self.claimant.ngo_organization.organization_name
                if self.claimant and self.claimant.ngo_organization
                else (self.claimant.full_name if self.claimant else None)
            ),
            "claimant_role": self.claimant.role if self.claimant else None,
            "needs_volunteer": bool(self.needs_volunteer),
            "status": self.status,
            "hold_expires_at": isoformat_utc(self.hold_expires_at),
            "hold_remaining_seconds": hold_remaining_seconds,
            "pickup_verified": self.pickup_verified_at is not None,
            "pickup_verified_at": isoformat_utc(self.pickup_verified_at),
            "delivery_photo_url": self.delivery_photo_url,
            "claimed_at": isoformat_utc(self.claimed_at),
            "completed_at": isoformat_utc(self.completed_at),
            "cancelled_at": isoformat_utc(self.cancelled_at),
            "listing": (
                self.listing.to_dict(include_private=include_private)
                if self.listing
                else None
            ),
            "volunteer_task": (
                latest_task.to_dict(include_private=include_private)
                if latest_task
                else None
            ),
        }
        if include_private:
            data["pickup_code"] = self.pickup_code
            data["delivery_otp"] = self.delivery_otp
            data["claimant_phone"] = self.claimant.phone if self.claimant else None
        return data


class VolunteerTask(db.Model):
    __tablename__ = "volunteer_tasks"

    task_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    claim_id = db.Column(
        BigIntPK,
        db.ForeignKey("claims.claim_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    volunteer_id = db.Column(
        BigIntPK,
        db.ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )
    dropoff_address = db.Column(db.String(255), nullable=False)
    dropoff_lat = db.Column(db.Numeric(9, 6), nullable=True)
    dropoff_lng = db.Column(db.Numeric(9, 6), nullable=True)
    status = db.Column(
        db.Enum("OPEN", "ASSIGNED", "PICKED_UP", "DELIVERED", "CANCELLED", name="task_status_enum"),
        nullable=False,
        default="OPEN",
    )
    handoff_notes = db.Column(db.String(255), nullable=True)
    assigned_at = db.Column(db.DateTime, nullable=True)
    picked_up_at = db.Column(db.DateTime, nullable=True)
    delivered_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    claim = db.relationship("Claim", back_populates="volunteer_tasks")
    volunteer = db.relationship("User", foreign_keys=[volunteer_id])

    __table_args__ = (
        db.Index("idx_volunteer_tasks_status_created", "status", "created_at"),
        db.Index("idx_volunteer_tasks_volunteer_status", "volunteer_id", "status"),
    )

    def to_dict(self, include_private: bool = False) -> dict:
        listing = self.claim.listing if self.claim else None
        recipient = self.claim.claimant if self.claim else None
        data = {
            "task_id": self.task_id,
            "claim_id": self.claim_id,
            "volunteer_id": self.volunteer_id,
            "volunteer_name": self.volunteer.full_name if self.volunteer else None,
            "status": self.status,
            "listing_title": listing.title if listing else None,
            "estimated_servings": listing.estimated_servings if listing else None,
            "pickup_address": listing.pickup_address if listing else None,
            "pickup_lat": float(listing.pickup_lat) if listing else None,
            "pickup_lng": float(listing.pickup_lng) if listing else None,
            "dropoff_address": self.dropoff_address,
            "dropoff_lat": float(self.dropoff_lat) if self.dropoff_lat is not None else None,
            "dropoff_lng": float(self.dropoff_lng) if self.dropoff_lng is not None else None,
            "collection_deadline": isoformat_utc(listing.collection_deadline) if listing else None,
            "hold_expires_at": isoformat_utc(self.claim.hold_expires_at) if self.claim else None,
            "assigned_at": isoformat_utc(self.assigned_at),
            "picked_up_at": isoformat_utc(self.picked_up_at),
            "delivered_at": isoformat_utc(self.delivered_at),
            "created_at": isoformat_utc(self.created_at),
        }
        if include_private:
            data["handoff_notes"] = self.handoff_notes
            data["pickup_instructions"] = listing.pickup_instructions if listing else None
            data["donor_name"] = listing.donor.full_name if listing and listing.donor else None
            data["donor_phone"] = listing.donor.phone if listing and listing.donor else None
            data["recipient_name"] = (
                recipient.ngo_organization.organization_name
                if recipient and recipient.ngo_organization
                else (recipient.full_name if recipient else None)
            )
            data["recipient_phone"] = recipient.phone if recipient else None
            data["pickup_verified"] = bool(self.claim and self.claim.pickup_verified_at)
            data["delivery_photo_url"] = self.claim.delivery_photo_url if self.claim else None
        return data
