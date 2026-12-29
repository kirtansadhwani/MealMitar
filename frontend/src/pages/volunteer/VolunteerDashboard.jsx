import { useCallback, useEffect, useState } from "react";
import api, { extractErrorMessage } from "../../services/api";
import HandoffRouteMap from "../../components/map/HandoffRouteMap";
import UrgencyBadge from "../../components/common/UrgencyBadge";
import HandoverVerificationModal from "../../components/claims/HandoverVerificationModal";

export default function VolunteerDashboard() {
  const [openTasks, setOpenTasks] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [tab, setTab] = useState("open");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [verifyingTask, setVerifyingTask] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [openRes, mineRes] = await Promise.all([
        api.get("/volunteer/tasks/open"),
        api.get("/volunteer/tasks/mine"),
      ]);
      setOpenTasks(openRes.data.tasks || []);
      setMyTasks(mineRes.data.tasks || []);
      setError("");
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAccept = async (taskId) => {
    setError("");
    setFeedback("");
    try {
      await api.post(`/volunteer/tasks/${taskId}/accept`);
      setFeedback("Task accepted! Full donor & recipient contact details are now visible.");
      setTab("mine");
      loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleStatusUpdate = async (taskId, status) => {
    setError("");
    setFeedback("");
    try {
      await api.patch(`/volunteer/tasks/${taskId}/status`, { status });
      setFeedback(`Task status updated to ${status}.`);
      loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="fw-bold mb-1">Volunteer Handoff Coordination</h2>
          <p className="text-muted small mb-0">
            Assist local donors and recipients in Hyderabad by coordinating community food
            handoffs.
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={loadAll}>
          <i className="bi bi-arrow-clockwise me-1" /> Refresh
        </button>
      </div>

      <div className="alert alert-light border small py-2 mb-3">
        <i className="bi bi-info-circle text-primary me-1" />
        <strong>Coordination Notice (SRS FR-VOL-006):</strong> MealMitar records community
        volunteer handoffs only and does not operate a dedicated transport fleet or automated
        logistics dispatch.
      </div>

      {error && <div className="alert alert-danger small py-2">{error}</div>}
      {feedback && <div className="alert alert-success small py-2">{feedback}</div>}

      <ul className="nav nav-pills mb-3 gap-2">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === "open" ? "active bg-success" : "text-dark border"}`}
            onClick={() => setTab("open")}
          >
            Open Handoff Queue ({openTasks.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === "mine" ? "active bg-success" : "text-dark border"}`}
            onClick={() => setTab("mine")}
          >
            My Assigned Tasks ({myTasks.length})
          </button>
        </li>
      </ul>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-success" />
        </div>
      ) : tab === "open" ? (
        openTasks.length === 0 ? (
          <div className="mm-card p-5 text-center text-muted">
            <i className="bi bi-bicycle fs-1 d-block mb-2" />
            No open volunteer handoff requests right now.
          </div>
        ) : (
          <div className="row g-3">
            {openTasks.map((t) => (
              <div className="col-lg-6" key={t.task_id}>
                <div className="mm-card p-3 h-100 d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <h5 className="fw-bold mb-0">{t.listing_title}</h5>
                    {t.hold_expires_at && (
                      <UrgencyBadge deadlineIso={t.hold_expires_at} prefix="Hold: " />
                    )}
                  </div>
                  <div className="small text-muted mb-2">
                    ~{t.estimated_servings} servings
                  </div>
                  <div className="small mb-1">
                    <strong className="text-success">Pickup:</strong> {t.pickup_address}
                  </div>
                  <div className="small mb-3">
                    <strong className="text-primary">Drop-off:</strong> {t.dropoff_address}
                  </div>
                  <HandoffRouteMap
                    pickupLat={t.pickup_lat}
                    pickupLng={t.pickup_lng}
                    dropoffLat={t.dropoff_lat}
                    dropoffLng={t.dropoff_lng}
                    height={170}
                  />
                  <div className="mt-3 text-end">
                    <button
                      type="button"
                      className="btn btn-mm-primary btn-sm px-4"
                      onClick={() => handleAccept(t.task_id)}
                    >
                      Accept Handoff Task
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : myTasks.length === 0 ? (
        <div className="mm-card p-5 text-center text-muted">
          You have not accepted any handoff tasks yet.
        </div>
      ) : (
        <div className="row g-3">
          {myTasks.map((t) => (
            <div className="col-lg-6" key={t.task_id}>
              <div className="mm-card p-3 h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h5 className="fw-bold mb-0">{t.listing_title}</h5>
                  <span className="badge mm-badge-info">{t.status}</span>
                </div>

                <div className="p-3 rounded-3 bg-light border small mb-3">
                  <div>
                    <strong>Pickup:</strong> {t.pickup_address}
                  </div>
                  {t.pickup_instructions && (
                    <div>
                      <strong>Pickup Note:</strong> {t.pickup_instructions}
                    </div>
                  )}
                  <div>
                    <strong>Donor:</strong> {t.donor_name} ({t.donor_phone})
                  </div>
                  <hr className="my-2" />
                  <div>
                    <strong>Drop-off:</strong> {t.dropoff_address}
                  </div>
                  <div>
                    <strong>Recipient:</strong> {t.recipient_name} ({t.recipient_phone})
                  </div>
                  {t.pickup_code && (
                    <div className="mt-2">
                      <strong>Verification Code:</strong>{" "}
                      <span className="mm-pickup-code">{t.pickup_code}</span>
                    </div>
                  )}
                </div>

                <HandoffRouteMap
                  pickupLat={t.pickup_lat}
                  pickupLng={t.pickup_lng}
                  dropoffLat={t.dropoff_lat}
                  dropoffLng={t.dropoff_lng}
                  height={160}
                />

                <div className="mt-3 d-flex flex-wrap gap-2 justify-content-end">
                  {t.status === "ASSIGNED" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleStatusUpdate(t.task_id, "CANCELLED")}
                      >
                        Withdraw
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-mm-primary"
                        onClick={() => setVerifyingTask(t)}
                      >
                        <i className="bi bi-shield-lock me-1" />
                        Verify Pickup OTP
                      </button>
                    </>
                  )}
                  {t.status === "PICKED_UP" && (
                    <button
                      type="button"
                      className="btn btn-sm btn-mm-saffron"
                      onClick={() => setVerifyingTask(t)}
                    >
                      <i className="bi bi-camera me-1" />
                      Delivery OTP + Photo Proof
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {verifyingTask && (
        <HandoverVerificationModal
          open={Boolean(verifyingTask)}
          claimId={verifyingTask.claim_id}
          taskId={verifyingTask.task_id}
          listingTitle={verifyingTask.listing_title}
          initialPickupVerified={verifyingTask.status === "PICKED_UP"}
          onClose={() => setVerifyingTask(null)}
          onCompleted={() => {
            setFeedback("Dual-OTP handover verified and recorded!");
            loadAll();
          }}
        />
      )}
    </div>
  );
}
