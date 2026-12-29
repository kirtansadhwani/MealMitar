from sqlalchemy import BigInteger, Integer
from app.extensions import db
from app.utils.time_utils import isoformat_utc, utc_now

BigIntPK = BigInteger().with_variant(Integer, "sqlite")


class NgoOrganization(db.Model):
    __tablename__ = "ngo_organizations"

    org_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    user_id = db.Column(
        BigIntPK,
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    organization_name = db.Column(db.String(160), nullable=False)
    registration_number = db.Column(db.String(100), nullable=False)
    organization_type = db.Column(
        db.Enum("NGO", "CHARITY", "SHELTER", "ORPHANAGE", "SOUP_KITCHEN", name="org_type_enum"),
        nullable=False,
        default="NGO",
    )
    intake_capacity_servings = db.Column(db.Integer, nullable=False, default=50)
    service_area = db.Column(db.String(150), nullable=False, default="Hyderabad, Sindh")
    verification_status = db.Column(
        db.Enum("PENDING", "APPROVED", "REJECTED", name="ngo_verification_enum"),
        nullable=False,
        default="PENDING",
        index=True,
    )
    reviewed_by = db.Column(
        BigIntPK, db.ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at = db.Column(db.DateTime, nullable=True)
    rejection_reason = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=False, default=utc_now, onupdate=utc_now)

    user = db.relationship("User", foreign_keys=[user_id], back_populates="ngo_organization")
    reviewer = db.relationship("User", foreign_keys=[reviewed_by])
    documents = db.relationship(
        "NgoDocument", back_populates="organization", cascade="all, delete-orphan"
    )

    def to_dict(self, include_documents: bool = False) -> dict:
        data = {
            "org_id": self.org_id,
            "user_id": self.user_id,
            "organization_name": self.organization_name,
            "registration_number": self.registration_number,
            "organization_type": self.organization_type,
            "intake_capacity_servings": self.intake_capacity_servings,
            "service_area": self.service_area,
            "verification_status": self.verification_status,
            "reviewed_by": self.reviewed_by,
            "reviewed_at": isoformat_utc(self.reviewed_at),
            "rejection_reason": self.rejection_reason,
            "created_at": isoformat_utc(self.created_at),
        }
        if include_documents:
            data["documents"] = [doc.to_dict() for doc in self.documents]
        return data


class NgoDocument(db.Model):
    __tablename__ = "ngo_documents"

    doc_id = db.Column(BigIntPK, primary_key=True, autoincrement=True)
    org_id = db.Column(
        BigIntPK,
        db.ForeignKey("ngo_organizations.org_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_type = db.Column(db.String(80), nullable=False)
    file_path = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(200), nullable=False)
    mime_type = db.Column(db.String(100), nullable=False)
    uploaded_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    organization = db.relationship("NgoOrganization", back_populates="documents")

    def to_dict(self) -> dict:
        return {
            "doc_id": self.doc_id,
            "org_id": self.org_id,
            "document_type": self.document_type,
            "original_filename": self.original_filename,
            "mime_type": self.mime_type,
            "uploaded_at": isoformat_utc(self.uploaded_at),
        }
