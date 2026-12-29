from sqlalchemy import BigInteger, Integer
from app.extensions import db
from app.utils.time_utils import isoformat_utc, utc_now

BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class FoodCategory(db.Model):
    __tablename__ = "food_categories"

    category_id = db.Column(db.SmallInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    name = db.Column(db.String(60), nullable=False, unique=True)
    default_shelf_life_hours = db.Column(db.Numeric(4, 1), nullable=False, default=4.0)
    is_perishable = db.Column(db.Boolean, nullable=False, default=True)

    listings = db.relationship("FoodListing", back_populates="category", lazy="dynamic")

    def to_dict(self) -> dict:
        return {
            "category_id": self.category_id,
            "name": self.name,
            "default_shelf_life_hours": float(self.default_shelf_life_hours),
            "is_perishable": bool(self.is_perishable),
        }


class FoodListing(db.Model):
    __tablename__ = "food_listings"

    listing_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    donor_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False
    )
    category_id = db.Column(
        db.SmallInteger().with_variant(Integer, "sqlite"),
        db.ForeignKey("food_categories.category_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=True)
    quantity_value = db.Column(db.Numeric(8, 2), nullable=False)
    quantity_unit = db.Column(
        db.Enum("SERVINGS", "KG", "PACKS", "TRAYS", name="quantity_unit_enum"),
        nullable=False,
        default="SERVINGS",
    )
    estimated_servings = db.Column(db.Integer, nullable=False)
    is_bulk = db.Column(db.Boolean, nullable=False, default=False)
    dietary_type = db.Column(
        db.Enum("VEG", "NON_VEG", "MIXED", name="dietary_type_enum"),
        nullable=False,
        default="MIXED",
    )
    image_url = db.Column(db.String(255), nullable=True)
    schedule_type = db.Column(
        db.Enum("INSTANT", "RECURRING", name="schedule_type_enum"),
        nullable=False,
        default="INSTANT",
    )
    recurrence_pattern = db.Column(db.String(100), nullable=True)
    food_condition = db.Column(
        db.Enum(
            "FRESHLY_COOKED",
            "PACKAGED_SEALED",
            "BAKERY_DAY_OLD",
            "REFRIGERATED",
            "RAW_PRODUCE",
            name="food_condition_enum",
        ),
        nullable=False,
        default="FRESHLY_COOKED",
    )
    prepared_at = db.Column(db.DateTime, nullable=True)
    pickup_address = db.Column(db.String(255), nullable=False)
    pickup_lat = db.Column(db.Numeric(9, 6), nullable=False)
    pickup_lng = db.Column(db.Numeric(9, 6), nullable=False)
    pickup_instructions = db.Column(db.String(255), nullable=True)
    collection_deadline = db.Column(db.DateTime, nullable=False)
    status = db.Column(
        db.Enum(
            "AVAILABLE",
            "RESERVED",
            "COMPLETED",
            "EXPIRED",
            "REMOVED",
            "MODERATED_REMOVED",
            name="listing_status_enum",
        ),
        nullable=False,
        default="AVAILABLE",
    )
    moderation_note = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    donor = db.relationship("User", back_populates="listings")
    category = db.relationship("FoodCategory", back_populates="listings")
    claims = db.relationship("Claim", back_populates="listing", lazy="dynamic")

    __table_args__ = (
        db.Index("idx_listings_status_deadline", "status", "collection_deadline"),
        db.Index("idx_listings_lat_lng", "pickup_lat", "pickup_lng"),
        db.Index("idx_listings_donor_created", "donor_id", "created_at"),
    )

    def to_dict(
        self,
        include_private: bool = False,
        distance_km: float | None = None,
        priority_score: float | None = None,
    ) -> dict:
        donor_display_name = self.donor.full_name if self.donor else "Donor"
        if self.donor and self.donor.donor_profile and self.donor.donor_profile.business_name:
            donor_display_name = self.donor.donor_profile.business_name

        remaining_seconds = max(
            0, int((self.collection_deadline - utc_now()).total_seconds())
        )
        data = {
            "listing_id": self.listing_id,
            "donor_id": self.donor_id,
            "donor_name": donor_display_name,
            "donor_type": (
                self.donor.donor_profile.donor_type
                if self.donor and self.donor.donor_profile
                else "INDIVIDUAL"
            ),
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else None,
            "title": self.title,
            "description": self.description,
            "quantity_value": float(self.quantity_value),
            "quantity_unit": self.quantity_unit,
            "estimated_servings": self.estimated_servings,
            "is_bulk": bool(self.is_bulk),
            "dietary_type": self.dietary_type or "MIXED",
            "image_url": self.image_url,
            "schedule_type": self.schedule_type or "INSTANT",
            "recurrence_pattern": self.recurrence_pattern,
            "food_condition": self.food_condition,
            "prepared_at": isoformat_utc(self.prepared_at),
            "pickup_address": self.pickup_address,
            "pickup_lat": float(self.pickup_lat),
            "pickup_lng": float(self.pickup_lng),
            "collection_deadline": isoformat_utc(self.collection_deadline),
            "remaining_seconds": remaining_seconds,
            "status": self.status,
            "moderation_note": self.moderation_note,
            "created_at": isoformat_utc(self.created_at),
            "updated_at": isoformat_utc(self.updated_at),
        }
        if include_private:
            data["pickup_instructions"] = self.pickup_instructions
            data["donor_phone"] = self.donor.phone if self.donor else None
        if distance_km is not None:
            data["distance_km"] = round(distance_km, 2)
        if priority_score is not None:
            data["priority_score"] = round(priority_score, 1)
        return data
