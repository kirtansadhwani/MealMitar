import { useState } from "react";
import api, { extractErrorMessage } from "../../services/api";

/**
 * Two-Step Dual-OTP Handover Verification Modal:
 *  - Step 1 (Pickup OTP): Volunteer / claimant enters the 6-digit Pickup OTP shown
 *    to the donor at the doorstep to mark food as Picked Up.
 *  - Step 2 (Delivery OTP + Drop-Off Photo Proof): Upon reaching the shelter or family,
 *    enters the recipient's 6-digit Delivery OTP + optional drop-off photo to complete
 *    the rescue and immediately update live MealMitar impact metrics.
 */
export default function HandoverVerificationModal({
  open,
  claimId,
  taskId = null,
  listingTitle,
  initialPickupVerified = false,
  onClose,
  onCompleted,
}) {
  const [step, setStep] = useState(initialPickupVerified ? 2 : 1);
  const [pickupOtp, setPickupOtp] = useState("");
  const [deliveryOtp, setDeliveryOtp] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (!open) return null;

  const handleVerifyPickup = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      if (taskId) {
        await api.patch(`/volunteer/tasks/${taskId}/status`, {
          status: "PICKED_UP",
          pickup_otp: pickupOtp.trim(),
        });
      } else {
        await api.post(`/claims/${claimId}/verify-pickup`, {
          pickup_otp: pickupOtp.trim(),
        });
      }
      setSuccessMsg("Step 1 verified! Food marked as Picked Up.");
      setStep(2);
    } catch (err) {
      setError(extractErrorMessage(err, "Pickup OTP verification failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelivery = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      let deliveryPhotoUrl = null;
      if (proofFile) {
        const fd = new FormData();
        fd.append("photo", proofFile);
        const uploadRes = await api.post("/claims/upload-proof", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        deliveryPhotoUrl = uploadRes.data.delivery_photo_url;
      }

      if (taskId) {
        await api.patch(`/volunteer/tasks/${taskId}/status`, {
          status: "DELIVERED",
          delivery_otp: deliveryOtp.trim(),
          delivery_photo_url: deliveryPhotoUrl,
        });
      } else {
        await api.post(`/claims/${claimId}/complete`, {
          delivery_otp: deliveryOtp.trim(),
          delivery_photo_url: deliveryPhotoUrl,
        });
      }

      setSuccessMsg("Delivery verified! Live MealMitar impact metrics have been updated.");
      setTimeout(() => {
        if (onCompleted) onCompleted();
        onClose();
      }, 900);
    } catch (err) {
      setError(extractErrorMessage(err, "Delivery OTP verification failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: "rgba(15, 63, 43, 0.6)", zIndex: 1065 }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
          <div
            className="modal-header text-white border-0"
            style={{ background: "linear-gradient(135deg, #0f3f2b 0%, #1b6b4a 100%)" }}
          >
            <div>
              <h5 className="modal-title fw-bold text-white mb-0">
                <i className="bi bi-shield-lock-fill text-warning me-2" />
                Dual-OTP Handover Verification
              </h5>
              <div className="small text-white-50 text-truncate" style={{ maxWidth: 360 }}>
                {listingTitle}
              </div>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} />
          </div>

          <div className="modal-body p-4">
            {/* Visual 2-Step Progress */}
            <div className="d-flex align-items-center justify-content-between mb-4">
              <div className="d-flex align-items-center gap-2">
                <span
                  className={`badge rounded-pill px-3 py-2 ${
                    step === 1 ? "bg-warning text-dark" : "bg-success text-white"
                  }`}
                >
                  {step > 1 ? <i className="bi bi-check-lg me-1" /> : "1."} Pickup OTP
                </span>
              </div>
              <div className="flex-grow-1 mx-2 border-top border-2" />
              <div className="d-flex align-items-center gap-2">
                <span
                  className={`badge rounded-pill px-3 py-2 ${
                    step === 2 ? "bg-warning text-dark" : "bg-light text-muted border"
                  }`}
                >
                  2. Delivery OTP + Photo
                </span>
              </div>
            </div>

            {error && <div className="alert alert-danger small py-2">{error}</div>}
            {successMsg && <div className="alert alert-success small py-2">{successMsg}</div>}

            {step === 1 ? (
              <form onSubmit={handleVerifyPickup}>
                <p className="small text-muted mb-3">
                  Ask the <strong>Donor</strong> at the pickup doorstep for their 6-digit{" "}
                  <strong>Pickup OTP</strong> to confirm you have collected the food.
                </p>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Donor Pickup OTP (6 digits) *</label>
                  <input
                    type="text"
                    maxLength={6}
                    className="form-control form-control-lg text-center fw-bold mm-tabular"
                    style={{ letterSpacing: "0.3em" }}
                    placeholder="000000"
                    value={pickupOtp}
                    onChange={(e) => setPickupOtp(e.target.value.toUpperCase())}
                    required
                    autoFocus
                  />
                </div>
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-mm-primary px-4" disabled={submitting}>
                    {submitting ? "Verifying..." : "Verify Pickup OTP"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleConfirmDelivery}>
                <p className="small text-muted mb-3">
                  Ask the <strong>Recipient / Shelter Coordinator</strong> for their 6-digit{" "}
                  <strong>Delivery OTP</strong> and optionally attach a quick drop-off photo proof.
                </p>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Recipient Delivery OTP (6 digits) *
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    className="form-control form-control-lg text-center fw-bold mm-tabular"
                    style={{ letterSpacing: "0.3em" }}
                    placeholder="000000"
                    value={deliveryOtp}
                    onChange={(e) => setDeliveryOtp(e.target.value.toUpperCase())}
                    required
                    autoFocus
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Drop-Off Photo Proof (optional — PNG, JPG, WEBP)
                  </label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="form-control form-control-sm"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setProofFile(file);
                      setProofPreview(URL.createObjectURL(file));
                    }}
                  />
                  {proofPreview && (
                    <img
                      src={proofPreview}
                      alt="Drop-off proof preview"
                      className="mt-2 rounded-3 border"
                      style={{ height: 92, width: 140, objectFit: "cover" }}
                    />
                  )}
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                    Close
                  </button>
                  <button type="submit" className="btn btn-mm-saffron px-4" disabled={submitting}>
                    {submitting ? "Completing..." : "Confirm Delivery & Update Impact"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
