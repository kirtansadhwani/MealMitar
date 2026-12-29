import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { extractErrorMessage } from "../../services/api";
import UrgencyBadge from "../../components/common/UrgencyBadge";
import { formatKarachiDateTime } from "../../utils/formatters";

const STATUS_BADGE = {
  AVAILABLE: "bg-success-subtle text-success",
  RESERVED: "bg-primary-subtle text-primary",
  COMPLETED: "bg-secondary-subtle text-secondary",
  EXPIRED: "bg-danger-subtle text-danger",
  REMOVED: "bg-light text-muted border",
  MODERATED_REMOVED: "bg-warning-subtle text-dark",
};

export default function DonorDashboard() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [codeInputs, setCodeInputs] = useState({});

  const loadListings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/listings/mine");
      setListings(res.data.listings || []);
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleRemove = async (listingId) => {
    if (!window.confirm("Remove this listing from active discovery?")) return;
    setFeedback("");
    setError("");
    try {
      await api.delete(`/listings/${listingId}`);
      setFeedback("Listing removed from active discovery.");
      loadListings();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleCompleteHandoff = async (claimId) => {
    setFeedback("");
    setError("");
    try {
      await api.post(`/claims/${claimId}/complete`, {
        pickup_code: codeInputs[claimId] || undefined,
      });
      setFeedback("Pickup confirmed! Donation has been added to your impact history.");
      loadListings();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h2 className="fw-bold mb-1">Donor Dashboard</h2>
          <p className="text-muted small mb-0">
            Publish surplus food in under 2 minutes and confirm pickup handoffs.
          </p>
        </div>
        <Link to="/donor/new" className="btn btn-mm-primary px-4">
          <i className="bi bi-plus-circle me-1" /> Post Surplus Food
        </Link>
      </div>

      {error && <div className="alert alert-danger small py-2">{error}</div>}
      {feedback && <div className="alert alert-success small py-2">{feedback}</div>}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success" />
        </div>
      ) : listings.length === 0 ? (
        <div className="mm-card p-5 text-center">
          <i className="bi bi-box-seam fs-1 text-muted d-block mb-2" />
          <h5 className="fw-bold">No surplus food listings yet</h5>
          <p className="text-muted small mb-3">
            Share edible surplus from your kitchen, bakery, canteen, or event with nearby
            recipients.
          </p>
          <Link to="/donor/new" className="btn btn-mm-primary">
            Create Your First Listing
          </Link>
        </div>
      ) : (
        <div className="row g-3">
          {listings.map((item) => (
            <div className="col-lg-6" key={item.listing_id}>
              <div className="mm-card p-3 h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <span
                      className={`badge rounded-pill me-2 ${
                        STATUS_BADGE[item.status] || "bg-light text-dark"
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.is_bulk && (
                      <span className="badge mm-badge-info">Bulk NGO Listing</span>
                    )}
                    <h5 className="fw-bold mt-2 mb-0">{item.title}</h5>
                  </div>
                  {item.status === "AVAILABLE" && (
                    <UrgencyBadge deadlineIso={item.collection_deadline} />
                  )}
                </div>

                <div className="small text-muted mb-2">
                  <strong>
                    {item.quantity_value} {item.quantity_unit.toLowerCase()}
                  </strong>{" "}
                  (~{item.estimated_servings} servings) &bull; {item.category_name}
                </div>
                <div className="small text-muted mb-2">
                  <i className="bi bi-geo-alt me-1" />
                  {item.pickup_address}
                </div>
                <div className="small text-muted mb-3">
                  Deadline (PKT): <strong>{formatKarachiDateTime(item.collection_deadline)}</strong>
                </div>

                {item.active_claim && (
                  <div className="p-3 rounded-3 bg-primary bg-opacity-10 border border-primary-subtle mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fw-bold small text-primary">
                        <i className="bi bi-bookmark-check me-1" />
                        Reserved by {item.active_claim.claimant_name}
                      </span>
                      <UrgencyBadge
                        deadlineIso={item.active_claim.hold_expires_at}
                        prefix="Hold: "
                      />
                    </div>
                    <div className="small mb-2">
                      Phone: <strong>{item.active_claim.claimant_phone}</strong> &bull; Step 1
                      Pickup OTP (share at doorstep):{" "}
                      <span className="mm-pickup-code">{item.active_claim.pickup_code}</span>
                    </div>
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Enter 6-char code to confirm handoff"
                        value={codeInputs[item.active_claim.claim_id] || ""}
                        onChange={(e) =>
                          setCodeInputs((prev) => ({
                            ...prev,
                            [item.active_claim.claim_id]: e.target.value.toUpperCase(),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-mm-primary"
                        onClick={() => handleCompleteHandoff(item.active_claim.claim_id)}
                      >
                        Confirm Pickup
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-auto pt-2 border-top d-flex gap-2">
                  {item.status === "AVAILABLE" && (
                    <>
                      <Link
                        to={`/donor/edit/${item.listing_id}`}
                        className="btn btn-sm btn-outline-secondary"
                      >
                        <i className="bi bi-pencil me-1" /> Edit
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleRemove(item.listing_id)}
                      >
                        <i className="bi bi-trash me-1" /> Remove
                      </button>
                    </>
                  )}
                  {item.status === "RESERVED" && (
                    <span className="small text-muted">
                      Editing locked while listing is actively reserved.
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
