import { useState } from "react";
import api, { extractErrorMessage } from "../../services/api";
import { HYDERABAD_CENTER } from "../../services/geocoding";
import LocationPickerMap from "../map/LocationPickerMap";
import UrgencyBadge from "../common/UrgencyBadge";

/**
 * Authoritative Claim Confirmation Modal (BR-006):
 * Never confirms optimistically — waits for server transaction 201 Created
 * and cleanly surfaces 409 Conflict if another claimant locked the listing first.
 */
export default function ClaimConfirmModal({ listing, user, onClose, onSuccess }) {
  const [needsVolunteer, setNeedsVolunteer] = useState(false);
  const [dropoff, setDropoff] = useState({
    address: user?.default_address || "",
    lat: user?.default_lat || HYDERABAD_CENTER.lat,
    lng: user?.default_lng || HYDERABAD_CENTER.lng,
  });
  const [handoffNotes, setHandoffNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!listing) return null;

  const handleConfirm = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload = {
        listing_id: listing.listing_id,
        needs_volunteer: needsVolunteer,
      };
      if (needsVolunteer) {
        payload.dropoff_address = dropoff.address;
        payload.dropoff_lat = dropoff.lat;
        payload.dropoff_lng = dropoff.lng;
        payload.handoff_notes = handoffNotes;
      }

      const res = await api.post("/claims", payload);
      onSuccess(res.data.claim);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to reserve this listing."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: "rgba(17, 24, 39, 0.55)" }}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content border-0 shadow-lg rounded-4">
          <div className="modal-header border-bottom">
            <div>
              <h5 className="modal-title fw-bold">Confirm Surplus Food Claim</h5>
              <div className="small text-muted">
                Protected by atomic database row locking &bull; 30-minute reservation hold
              </div>
            </div>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>

          <form onSubmit={handleConfirm}>
            <div className="modal-body">
              {error && <div className="alert alert-danger small py-2">{error}</div>}

              <div className="p-3 rounded-3 bg-light border mb-3">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div>
                    <h6 className="fw-bold mb-1">{listing.title}</h6>
                    <div className="small text-muted">
                      {listing.quantity_value} {listing.quantity_unit.toLowerCase()} (~
                      {listing.estimated_servings} est. servings) &bull; {listing.pickup_address}
                    </div>
                  </div>
                  <UrgencyBadge deadlineIso={listing.collection_deadline} />
                </div>
              </div>

              <div className="form-check form-switch mb-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="mmNeedsVolunteer"
                  checked={needsVolunteer}
                  onChange={(e) => setNeedsVolunteer(e.target.checked)}
                />
                <label className="form-check-label fw-semibold small" htmlFor="mmNeedsVolunteer">
                  Request community volunteer pickup handoff
                </label>
                <div className="form-text">
                  Optional coordination queue only — MealMitar does not guarantee a dedicated
                  delivery vehicle.
                </div>
              </div>

              {needsVolunteer && (
                <div className="p-3 rounded-3 border bg-white mb-3">
                  <label className="form-label fw-semibold small">Drop-off Location *</label>
                  <input
                    type="text"
                    className="form-control form-control-sm mb-2"
                    placeholder="Enter drop-off street address in Hyderabad"
                    value={dropoff.address}
                    onChange={(e) => setDropoff((d) => ({ ...d, address: e.target.value }))}
                    required
                  />
                  <LocationPickerMap
                    lat={dropoff.lat}
                    lng={dropoff.lng}
                    address={dropoff.address}
                    height={190}
                    onLocationChange={(loc) => setDropoff(loc)}
                  />
                  <div className="mt-2">
                    <label className="form-label fw-semibold small">Handoff Notes (optional)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Gate number, landmark, or recipient contact note"
                      value={handoffNotes}
                      onChange={(e) => setHandoffNotes(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="alert alert-light border small mb-0">
                <i className="bi bi-shield-exclamation text-warning me-1" />
                By claiming, you acknowledge MealMitar does not inspect or certify food safety and
                that unclaimed holds automatically expire after 30 minutes (or at the collection
                deadline).
              </div>
            </div>

            <div className="modal-footer border-top">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-mm-primary px-4" disabled={submitting}>
                {submitting ? "Locking & Reserving..." : "Confirm Reservation"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
