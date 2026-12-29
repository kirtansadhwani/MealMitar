import os
import uuid
from flask import Blueprint, current_app, jsonify, request, send_file
from werkzeug.utils import secure_filename

from app.extensions import db
from app.middleware.rbac import get_current_user, roles_required
from app.models import NgoDocument, NgoOrganization
from app.services.audit_service import record_audit

ngo_bp = Blueprint("ngo", __name__, url_prefix="/api/v1/ngo")


def _allowed_file(filename: str) -> bool:
    if "." not in filename:
        return False
    ext = filename.rsplit(".", 1)[1].lower()
    return ext in current_app.config.get("ALLOWED_DOC_EXTENSIONS", {"pdf", "png", "jpg", "jpeg"})


@ngo_bp.route("/status", methods=["GET"])
@roles_required("NGO")
def get_ngo_status():
    user = get_current_user()
    org = user.ngo_organization
    if org is None:
        return jsonify({"error": "NGO organization profile not found."}), 404
    return jsonify({"organization": org.to_dict(include_documents=True)}), 200


@ngo_bp.route("/profile", methods=["PATCH"])
@roles_required("NGO")
def update_ngo_profile():
    user = get_current_user()
    org = user.ngo_organization
    if org is None:
        return jsonify({"error": "NGO organization profile not found."}), 404

    data = request.get_json(silent=True) or {}
    if "organization_name" in data and (data["organization_name"] or "").strip():
        org.organization_name = data["organization_name"].strip()
    if "registration_number" in data and (data["registration_number"] or "").strip():
        org.registration_number = data["registration_number"].strip()
    if "service_area" in data and (data["service_area"] or "").strip():
        org.service_area = data["service_area"].strip()
    if "intake_capacity_servings" in data:
        try:
            cap = max(1, min(int(data["intake_capacity_servings"]), 5000))
            org.intake_capacity_servings = cap
            user.intake_capacity = cap
        except (TypeError, ValueError):
            return jsonify({"error": "Intake capacity must be a positive integer."}), 422

    # If previously rejected, allow resubmitting to PENDING review
    if data.get("resubmit_for_review") and org.verification_status == "REJECTED":
        org.verification_status = "PENDING"
        org.rejection_reason = None
        record_audit(
            actor_id=user.user_id,
            entity_type="NGO_ORG",
            entity_id=org.org_id,
            action="NGO_RESUBMITTED",
            old_status="REJECTED",
            new_status="PENDING",
        )

    db.session.commit()
    return jsonify({"organization": org.to_dict(include_documents=True)}), 200


@ngo_bp.route("/documents", methods=["POST"])
@roles_required("NGO")
def upload_ngo_document():
    user = get_current_user()
    org = user.ngo_organization
    if org is None:
        return jsonify({"error": "NGO organization profile not found."}), 404

    if "file" not in request.files:
        return jsonify({"error": "A credential file ('file') is required."}), 400

    uploaded = request.files["file"]
    if not uploaded or not uploaded.filename:
        return jsonify({"error": "No file selected."}), 400
    if not _allowed_file(uploaded.filename):
        return (
            jsonify(
                {"error": "Unsupported file type. Allowed formats: PDF, PNG, JPG, JPEG."}
            ),
            422,
        )

    doc_type = (request.form.get("document_type") or "Registration Certificate").strip()[:80]
    safe_original = secure_filename(uploaded.filename)
    unique_name = f"org_{org.org_id}_{uuid.uuid4().hex}_{safe_original}"

    upload_dir = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_dir, exist_ok=True)
    full_path = os.path.join(upload_dir, unique_name)
    uploaded.save(full_path)

    doc = NgoDocument(
        org_id=org.org_id,
        document_type=doc_type,
        file_path=unique_name,
        original_filename=safe_original,
        mime_type=uploaded.mimetype or "application/octet-stream",
    )
    db.session.add(doc)

    if org.verification_status == "REJECTED":
        org.verification_status = "PENDING"
        org.rejection_reason = None

    record_audit(
        actor_id=user.user_id,
        entity_type="NGO_ORG",
        entity_id=org.org_id,
        action="DOCUMENT_UPLOADED",
        details={"document_type": doc_type, "filename": safe_original},
    )
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Credential document uploaded for administrative review.",
                "document": doc.to_dict(),
                "verification_status": org.verification_status,
            }
        ),
        201,
    )


@ngo_bp.route("/documents/<int:doc_id>", methods=["GET"])
@roles_required("NGO", "ADMIN")
def download_ngo_document(doc_id: int):
    """Restricted download for owning NGO or Administrator only (NFR-SEC-006)."""
    user = get_current_user()
    doc = db.session.get(NgoDocument, doc_id)
    if doc is None:
        return jsonify({"error": "Document not found."}), 404

    org = db.session.get(NgoOrganization, doc.org_id)
    if user.role != "ADMIN" and (org is None or org.user_id != user.user_id):
        return jsonify({"error": "You are not authorized to access this credential document."}), 403

    full_path = os.path.join(current_app.config["UPLOAD_FOLDER"], doc.file_path)
    if not os.path.isfile(full_path):
        return jsonify({"error": "Stored credential file is unavailable."}), 404

    return send_file(
        full_path,
        mimetype=doc.mime_type,
        as_attachment=False,
        download_name=doc.original_filename,
    )
