import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import api, { extractErrorMessage } from "../../services/api";
import { formatKarachiDateTime } from "../../utils/formatters";

export default function NgoVerificationPage() {
  const { refreshUser } = useAuth();
  const [org, setOrg] = useState(null);
  const [docType, setDocType] = useState("Social Welfare Registration Certificate");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const res = await api.get("/ngo/status");
      setOrg(res.data.organization);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a PDF, PNG, or JPG credential file.");
      return;
    }
    setUploading(true);
    setError("");
    setFeedback("");
    try {
      const formData = new FormData();
      formData.append("document_type", docType);
      formData.append("file", file);
      await api.post("/ngo/documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setFeedback("Credential uploaded! An administrator will review your NGO shortly.");
      setFile(null);
      await loadStatus();
      await refreshUser();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  if (!org) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success" />
      </div>
    );
  }

  const statusTone =
    org.verification_status === "APPROVED"
      ? "success"
      : org.verification_status === "REJECTED"
        ? "danger"
        : "warning";

  return (
    <div className="container py-4">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <h2 className="fw-bold mb-1">NGO Verification Center</h2>
          <p className="text-muted small mb-4">
            Submit official registration documents to unlock bulk surplus claims (20+ servings).
            Uploaded credentials are stored privately and restricted to Administrators.
          </p>

          <div className={`alert alert-${statusTone} d-flex justify-content-between align-items-center`}>
            <div>
              <strong>Status: {org.verification_status}</strong>
              <div className="small">
                {org.verification_status === "APPROVED" &&
                  "Your organization is verified. Bulk-claim permissions are active."}
                {org.verification_status === "PENDING" &&
                  "Your registration is awaiting administrator review."}
                {org.verification_status === "REJECTED" &&
                  `Rejection note: ${org.rejection_reason || "Please upload clearer credentials."}`}
              </div>
            </div>
            <span className="badge text-bg-light border">{org.registration_number}</span>
          </div>

          {error && <div className="alert alert-danger small py-2">{error}</div>}
          {feedback && <div className="alert alert-success small py-2">{feedback}</div>}

          <div className="mm-card p-4 mb-4">
            <h5 className="fw-bold mb-3">Upload Supporting Credential</h5>
            <form onSubmit={handleUpload}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Document Type</label>
                <input
                  type="text"
                  className="form-control"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">
                  Credential File (PDF, PNG, JPG — max 5 MB)
                </label>
                <input
                  type="file"
                  className="form-control"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-mm-primary" disabled={uploading}>
                {uploading ? "Uploading..." : "Upload for Admin Review"}
              </button>
            </form>
          </div>

          <div className="mm-card p-4">
            <h5 className="fw-bold mb-3">Submitted Documents ({org.documents?.length || 0})</h5>
            {!org.documents || org.documents.length === 0 ? (
              <p className="text-muted small mb-0">No documents uploaded yet.</p>
            ) : (
              <ul className="list-group list-group-flush">
                {org.documents.map((doc) => (
                  <li
                    key={doc.doc_id}
                    className="list-group-item px-0 d-flex justify-content-between align-items-center"
                  >
                    <div>
                      <div className="fw-semibold small">{doc.document_type}</div>
                      <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                        {doc.original_filename} &bull; Uploaded{" "}
                        {formatKarachiDateTime(doc.uploaded_at)}
                      </div>
                    </div>
                    <span className="badge text-bg-light border">Private</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
