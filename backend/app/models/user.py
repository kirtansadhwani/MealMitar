from sqlalchemy import BigInteger, Integer
from app.extensions import db
from app.utils.time_utils import isoformat_utc, utc_now

BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class User(db.Model):
    __tablename__ = "users"

    user_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(191), nullable=False, unique=True, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(25), nullable=False)
    role = db.Column(
        db.Enum("DONOR", "RECIPIENT", "NGO", "VOLUNTEER", "ADMIN", name="user_role_enum"),
        nullable=False,
    )
    account_status = db.Column(
        db.Enum("ACTIVE", "SUSPENDED", "DEACTIVATED", name="account_status_enum"),
        nullable=False,
        default="ACTIVE",
    )
    default_address = db.Column(db.String(255), nullable=True)
    default_lat = db.Column(db.Numeric(9, 6), nullable=True)
    default_lng = db.Column(db.Numeric(9, 6), nullable=True)
    intake_capacity = db.Column(db.Integer, nullable=False, default=5)
    no_show_count = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    # Relationships
    donor_profile = db.relationship(
        "DonorProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    ngo_organization = db.relationship(
        "NgoOrganization",
        foreign_keys="NgoOrganization.user_id",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )
    listings = db.relationship("FoodListing", back_populates="donor", lazy="dynamic")
    claims = db.relationship("Claim", back_populates="claimant", lazy="dynamic")
    notifications = db.relationship(
        "Notification", back_populates="user", lazy="dynamic", cascade="all, delete-orphan"
    )

    __table_args__ = (
        db.Index("idx_users_role_status", "role", "account_status"),
        db.Index("idx_users_lat_lng", "default_lat", "default_lng"),
    )

    @property
    def is_verified_ngo(self) -> bool:
        return (
            self.role == "NGO"
            and self.ngo_organization is not None
            and self.ngo_organization.verification_status == "APPROVED"
        )

    @property
    def effective_intake_capacity(self) -> int:
        if self.role == "NGO" and self.ngo_organization is not None:
            return self.ngo_organization.intake_capacity_servings
        return self.intake_capacity or 5

    def to_dict(self, include_private: bool = True) -> dict:
        data = {
            "user_id": self.user_id,
            "full_name": self.full_name,
            "role": self.role,
            "account_status": self.account_status,
            "intake_capacity": self.effective_intake_capacity,
            "no_show_count": self.no_show_count,
            "created_at": isoformat_utc(self.created_at),
        }
        if include_private:
            data.update(
                {
                    "email": self.email,
                    "phone": self.phone,
                    "default_address": self.default_address,
                    "default_lat": float(self.default_lat) if self.default_lat is not None else None,
                    "default_lng": float(self.default_lng) if self.default_lng is not None else None,
                }
            )
        if self.donor_profile:
            data["donor_profile"] = self.donor_profile.to_dict()
        if self.ngo_organization:
            data["ngo_organization"] = self.ngo_organization.to_dict(include_documents=include_private)
        return data


class DonorProfile(db.Model):
    __tablename__ = "donor_profiles"

    user_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True
    )
    donor_type = db.Column(
        db.Enum("INDIVIDUAL", "COMMERCIAL", name="donor_type_enum"),
        nullable=False,
        default="INDIVIDUAL",
    )
    business_name = db.Column(db.String(150), nullable=True)
    business_address = db.Column(db.String(255), nullable=True)
    is_founding_partner = db.Column(db.Boolean, nullable=False, default=False)

    user = db.relationship("User", back_populates="donor_profile")

    def to_dict(self) -> dict:
        return {
            "donor_type": self.donor_type,
            "business_name": self.business_name,
            "business_address": self.business_address,
            "is_founding_partner": bool(self.is_founding_partner),
        }


class JwtBlocklist(db.Model):
    __tablename__ = "jwt_blocklist"

    id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    jti = db.Column(db.String(64), nullable=False, unique=True, index=True)
    user_id = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    expires_at = db.Column(db.DateTime, nullable=False, index=True)
    revoked_at = db.Column(db.DateTime, nullable=False, default=utc_now)
