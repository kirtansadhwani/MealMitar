import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { extractErrorMessage } from "../../services/api";
import UrgencyBadge from "../../components/common/UrgencyBadge";
import HandoverVerificationModal from "../../components/claims/HandoverVerificationModal";
import { formatKarachiDateTime } from "../../utils/formatters";

export default function MyClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [verifyingClaim, setVerifyingClaim] = useState(null);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/claims/mine");
      setClaims(res.data.claims || []);
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const handleCancel = async (claimId) => {
    if (!window.confirm("Release this reservation hold so another recipient can claim it?")) return;
    setError("");
    setFeedback("");
    try {
      await api.post(`/claims/${claimId}/cancel`);
      setFeedback("Reservation hold released.");
      loadClaims();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">My Claims &amp; Reservations</h2>
          <p className="text-muted small mb-0">
            Present your 6-character pickup code to the donor before your reservation hold expires.
          </p>
        </div>
        <Link to="/discover" className="btn btn-mm-outline btn-sm">
          <i className="bi bi-geo-alt me-1" /> Browse More Food
        </Link>
      </div>

      {error && <div className="alert alert-danger small py-2">{error}</div>}
      {feedback && <div className="alert alert-success small py-2">{feedback}</div>}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success" />
        </div>
      ) : claims.length === 0 ? (
        <div className="mm-card p-5 text-center">
          <i className="bi bi-bookmark-check fs-1 text-muted d-block mb-2" />
          <h5 className="fw-bold">No claims yet</h5>
          <p className="text-muted small mb-3">
            Explore active listings on the Hyderabad map to reserve nearby surplus food.
          </p>
          <Link to="/discover" className="btn btn-mm-primary">
            Open Discovery Map
          </Link>
        </div>
      ) : (
        <div className="row g-3">
          {claims.map((c) => (
            <div className="col-lg-6" key={c.claim_id}>
              <div className="mm-card p-3 h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <span
                      className={`badge rounded-pill me-2 ${
                        c.status === "ACTIVE_HOLD"
                          ? "bg-primary-subtle text-primary"
                          : c.status === "COMPLETED"
                            ? "bg-success-subtle text-success"
                            : "bg-danger-subtle text-danger"
                      }`}
                    >
                      {c.status}
                    </span>
                    <h5 className="fw-bold mt-2 mb-0">{c.listing?.title}</h5>
                  </div>
                  {c.status === "ACTIVE_HOLD" && (
                    <UrgencyBadge deadlineIso={c.hold_expires_at} prefix="Hold: " />
                  )}
                </div>

                {c.status === "ACTIVE_HOLD" && (
                  <div className="p-3 rounded-3 bg-light border mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="small fw-semibold">
                        Step 2 Delivery OTP (share on delivery):
                      </span>
                      <span className="mm-pickup-code">{c.delivery_otp || c.pickup_code}</span>
                    </div>
                    <div className="small text-muted mb-2">
                      Pickup Status:{" "}
                      {c.pickup_verified ? (
                        <span className="badge bg-success-subtle text-success">
                          Pickup OTP Verified
                        </span>
                      ) : (
                        <span className="badge bg-warning-subtle text-dark">
                          Awaiting Doorstep Pickup OTP
                        </span>
                      )}
                    </div>
                    <div className="small">
                      <strong>Pickup Address:</strong> {c.listing?.pickup_address}
                    </div>
                    {c.listing?.pickup_instructions && (
                      <div className="small">
                        <strong>Instructions:</strong> {c.listing.pickup_instructions}
                      </div>
                    )}
                    {c.listing?.donor_phone && (
                      <div className="small">
                        <strong>Donor Contact:</strong> {c.listing.donor_name} (
                        {c.listing.donor_phone})
                      </div>
                    )}
                  </div>
                )}

                {c.delivery_photo_url && (
                  <div className="mb-3">
                    <div className="small fw-semibold text-success mb-1">
                      <i className="bi bi-camera-fill me-1" />
                      Verified Delivery Photo Proof
                    </div>
                    <img
                      src={c.delivery_photo_url}
                      alt="Delivery proof"
                      className="rounded-3 border"
                      style={{ height: 90, width: 140, objectFit: "cover" }}
                    />
                  </div>
                )}

                {c.volunteer_task && (
                  <div className="p-2 px-3 rounded-3 bg-info bg-opacity-10 border border-info-subtle small mb-3">
                    <i className="bi bi-bicycle me-1 text-primary" />
                    <strong>Volunteer Handoff:</strong> {c.volunteer_task.status}
                    {c.volunteer_task.volunteer_name && (
                      <span> &bull; Volunteer: {c.volunteer_task.volunteer_name}</span>
                    )}
                  </div>
                )}

                <div className="small text-muted mt-auto pt-2 border-top d-flex justify-content-between align-items-center">
                  <span>Claimed: {formatKarachiDateTime(c.claimed_at)}</span>
                  {c.status === "ACTIVE_HOLD" && (
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-mm-primary"
                        onClick={() => setVerifyingClaim(c)}
                      >
                        Dual-OTP Handover
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleCancel(c.claim_id)}
                      >
                        Cancel Hold
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {verifyingClaim && (
        <HandoverVerificationModal
          open={Boolean(verifyingClaim)}
          claimId={verifyingClaim.claim_id}
          listingTitle={verifyingClaim.listing?.title}
          initialPickupVerified={Boolean(verifyingClaim.pickup_verified)}
          onClose={() => setVerifyingClaim(null)}
          onCompleted={() => {
            setFeedback("Handover verified! Impact metrics updated.");
            loadClaims();
          }}
        />
      )}
    </div>
  );
}
