import { useCallback, useEffect, useState } from "react";
import api, { extractErrorMessage } from "../../services/api";
import { formatKarachiDateTime } from "../../utils/formatters";

export default function AdminDashboard() {
  const [tab, setTab] = useState("ngos");
  const [ngos, setNgos] = useState([]);
  const [listings, setListings] = useState([]);
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [ngoRes, listRes, userRes, sumRes] = await Promise.all([
        api.get("/admin/ngos"),
        api.get("/admin/listings"),
        api.get("/admin/users"),
        api.get("/impact/summary"),
      ]);
      setNgos(ngoRes.data.ngos || []);
      setListings(listRes.data.listings || []);
      setUsers(userRes.data.users || []);
      setSummary(sumRes.data);
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyNgo = async (orgId, decision) => {
    let rejection_reason;
    if (decision === "REJECTED") {
      rejection_reason = window.prompt("Enter rejection reason for this NGO:");
      if (!rejection_reason) return;
    }
    setError("");
    setFeedback("");
    try {
      await api.patch(`/admin/ngos/${orgId}/verify`, { decision, rejection_reason });
      setFeedback(`NGO status updated to ${decision}.`);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleOpenDocument = async (docId) => {
    try {
      const res = await api.get(`/ngo/documents/${docId}`, { responseType: "blob" });
      const blobUrl = URL.createObjectURL(res.data);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to open credential document."));
    }
  };

  const handleModerateListing = async (listingId, action) => {
    const reason =
      action === "REMOVE"
        ? window.prompt("Enter moderation reason:", "Policy or safety violation")
        : "Restored by administrator";
    if (action === "REMOVE" && !reason) return;

    setError("");
    setFeedback("");
    try {
      await api.patch(`/admin/listings/${listingId}/moderate`, { action, reason });
      setFeedback(`Listing moderation '${action}' applied.`);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleToggleUser = async (userId, nextStatus) => {
    setError("");
    setFeedback("");
    try {
      await api.patch(`/admin/users/${userId}/status`, { account_status: nextStatus });
      setFeedback(`Account status updated to ${nextStatus}.`);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">Administrator Console</h2>
          <p className="text-muted small mb-0">
            Verify NGO credentials, moderate surplus listings, review no-show accountability, and
            monitor impact.
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={loadData}>
          <i className="bi bi-arrow-clockwise me-1" /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-danger small py-2">{error}</div>}
      {feedback && <div className="alert alert-success small py-2">{feedback}</div>}

      {/* Top KPI Row */}
      {summary && (
        <div className="row g-3 mb-4">
          {[
            { label: "Meals Rescued", value: summary.total_meals_rescued, tone: "text-success" },
            {
              label: "Waste Diverted (kg)",
              value: `${summary.total_waste_diverted_kg} kg`,
              tone: "text-primary",
            },
            { label: "Verified NGOs", value: summary.verified_ngos, tone: "text-dark" },
            { label: "Pending NGO Reviews", value: summary.pending_ngos, tone: "text-warning" },
          ].map((kpi) => (
            <div className="col-6 col-lg-3" key={kpi.label}>
              <div className="mm-card p-3">
                <div className="small text-muted">{kpi.label}</div>
                <div className={`mm-kpi-value mm-tabular mt-1 ${kpi.tone}`}>{kpi.value}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ul className="nav nav-tabs mb-3">
        {[
          { id: "ngos", label: `NGO Verification (${ngos.length})` },
          { id: "listings", label: `Listing Moderation (${listings.length})` },
          { id: "users", label: `Users & No-Shows (${users.length})` },
          { id: "analytics", label: "Impact Breakdown" },
        ].map((t) => (
          <li className="nav-item" key={t.id}>
            <button
              type="button"
              className={`nav-link ${tab === t.id ? "active fw-semibold text-success" : "text-muted"}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {tab === "ngos" && (
        <div className="row g-3">
          {ngos.map((org) => (
            <div className="col-lg-6" key={org.org_id}>
              <div className="mm-card p-3 h-100">
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <h5 className="fw-bold mb-0">{org.organization_name}</h5>
                    <div className="small text-muted">
                      Reg #: <strong>{org.registration_number}</strong> &bull;{" "}
                      {org.organization_type} &bull; Capacity: {org.intake_capacity_servings}{" "}
                      servings
                    </div>
                  </div>
                  <span
                    className={`badge rounded-pill ${
                      org.verification_status === "APPROVED"
                        ? "bg-success-subtle text-success"
                        : org.verification_status === "REJECTED"
                          ? "bg-danger-subtle text-danger"
                          : "bg-warning-subtle text-dark"
                    }`}
                  >
                    {org.verification_status}
                  </span>
                </div>

                <div className="small text-muted mb-2">
                  Contact: {org.contact_name} ({org.contact_email} &bull; {org.contact_phone})
                </div>

                <div className="mb-3">
                  <div className="small fw-semibold mb-1">Uploaded Credentials:</div>
                  {!org.documents || org.documents.length === 0 ? (
                    <span className="small text-muted">No files uploaded yet.</span>
                  ) : (
                    <div className="d-flex flex-wrap gap-2">
                      {org.documents.map((doc) => (
                        <button
                          key={doc.doc_id}
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => handleOpenDocument(doc.doc_id)}
                        >
                          <i className="bi bi-file-earmark-text me-1" />
                          {doc.document_type}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="d-flex gap-2 pt-2 border-top">
                  {org.verification_status !== "APPROVED" && (
                    <button
                      type="button"
                      className="btn btn-sm btn-mm-primary"
                      onClick={() => handleVerifyNgo(org.org_id, "APPROVED")}
                    >
                      Approve &amp; Unlock Bulk Claims
                    </button>
                  )}
                  {org.verification_status !== "REJECTED" && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleVerifyNgo(org.org_id, "REJECTED")}
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "listings" && (
        <div className="mm-card table-responsive">
          <table className="table table-hover align-middle mb-0 small">
            <thead className="table-light">
              <tr>
                <th>Listing</th>
                <th>Donor</th>
                <th>Servings</th>
                <th>Status</th>
                <th>Deadline (PKT)</th>
                <th className="text-end">Moderation</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.listing_id}>
                  <td>
                    <div className="fw-semibold">{l.title}</div>
                    <div className="text-muted">{l.pickup_address}</div>
                  </td>
                  <td>{l.donor_name}</td>
                  <td>{l.estimated_servings}</td>
                  <td>
                    <span className="badge text-bg-light border">{l.status}</span>
                  </td>
                  <td>{formatKarachiDateTime(l.collection_deadline)}</td>
                  <td className="text-end">
                    {l.status === "AVAILABLE" || l.status === "RESERVED" ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleModerateListing(l.listing_id, "REMOVE")}
                      >
                        Remove
                      </button>
                    ) : l.status === "MODERATED_REMOVED" ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success"
                        onClick={() => handleModerateListing(l.listing_id, "RESTORE")}
                      >
                        Restore
                      </button>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div className="mm-card table-responsive">
          <table className="table table-hover align-middle mb-0 small">
            <thead className="table-light">
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>No-Shows</th>
                <th>Status</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.user_id}>
                  <td className="fw-semibold">{u.full_name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className="badge text-bg-light border">{u.role}</span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        u.no_show_count >= 2 ? "bg-danger-subtle text-danger" : "bg-light text-dark"
                      }`}
                    >
                      {u.no_show_count}
                    </span>
                  </td>
                  <td>{u.account_status}</td>
                  <td className="text-end">
                    {u.role !== "ADMIN" &&
                      (u.account_status === "ACTIVE" ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleToggleUser(u.user_id, "SUSPENDED")}
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success"
                          onClick={() => handleToggleUser(u.user_id, "ACTIVE")}
                        >
                          Reactivate
                        </button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "analytics" && summary && (
        <div className="mm-card p-4">
          <h5 className="fw-bold mb-3">Rescued Food by Category</h5>
          {summary.by_category.length === 0 ? (
            <p className="text-muted small">
              Complete a donation handoff to populate category analytics.
            </p>
          ) : (
            <div className="table-responsive mb-3">
              <table className="table table-sm align-middle">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Completed Donations</th>
                    <th>Meals Rescued</th>
                    <th>Est. Waste Diverted (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.by_category.map((row) => (
                    <tr key={row.category}>
                      <td className="fw-semibold">{row.category}</td>
                      <td>{row.donations}</td>
                      <td>{row.meals_rescued}</td>
                      <td>{row.waste_diverted_kg} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="alert alert-light border small mb-0">
            <strong>Methodology ({summary.methodology.conversion_rule_version}):</strong>{" "}
            {summary.methodology.note}
          </div>
        </div>
      )}
    </div>
  );
}
