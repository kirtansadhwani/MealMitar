from sqlalchemy import BigInteger, Integer
from app.extensions import db
from app.utils.time_utils import isoformat_utc, utc_now

BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class PartnerApplication(db.Model):
    __tablename__ = "partner_applications"

    application_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    organization_name = db.Column(db.String(160), nullable=False)
    partner_type = db.Column(
        db.Enum(
            "RESTAURANT",
            "BAKERY",
            "EVENT_HALL",
            "RELIGIOUS_KITCHEN",
            "NGO_SHELTER",
            "INSTITUTION",
            name="partner_type_enum",
        ),
        nullable=False,
        default="RESTAURANT",
    )
    frequency = db.Column(
        db.Enum("ONE_TIME", "RECURRING", name="partner_freq_enum"),
        nullable=False,
        default="RECURRING",
    )
    hyderabad_address = db.Column(db.String(255), nullable=False)
    contact_name = db.Column(db.String(120), nullable=False)
    contact_phone = db.Column(db.String(30), nullable=False)
    avg_surplus_capacity = db.Column(db.Integer, nullable=False, default=25)
    notes = db.Column(db.String(500), nullable=True)
    status = db.Column(
        db.Enum("PENDING", "CONTACTED", "ONBOARDED", name="partner_app_status_enum"),
        nullable=False,
        default="PENDING",
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "application_id": self.application_id,
            "organization_name": self.organization_name,
            "partner_type": self.partner_type,
            "frequency": self.frequency,
            "hyderabad_address": self.hyderabad_address,
            "contact_name": self.contact_name,
            "avg_surplus_capacity": self.avg_surplus_capacity,
            "status": self.status,
            "created_at": isoformat_utc(self.created_at),
        }


class VolunteerApplication(db.Model):
    __tablename__ = "volunteer_applications"

    application_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(30), nullable=False)
    hyderabad_zone = db.Column(db.String(120), nullable=False)
    vehicle_type = db.Column(
        db.Enum("BIKE", "CAR", "ON_FOOT", name="vehicle_type_enum"),
        nullable=False,
        default="BIKE",
    )
    availability = db.Column(db.String(120), nullable=False)
    notes = db.Column(db.String(400), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    def to_dict(self) -> dict:
        return {
            "application_id": self.application_id,
            "full_name": self.full_name,
            "hyderabad_zone": self.hyderabad_zone,
            "vehicle_type": self.vehicle_type,
            "availability": self.availability,
            "created_at": isoformat_utc(self.created_at),
        }


class NewsletterSubscriber(db.Model):
    __tablename__ = "newsletter_subscribers"

    subscriber_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    email = db.Column(db.String(191), nullable=False, unique=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
