import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api, { extractErrorMessage } from "../../services/api";
import { HYDERABAD_AREAS } from "../../services/geocoding";

export default function VolunteerPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    phone: user?.phone || "",
    hyderabad_zone: HYDERABAD_AREAS[0].name,
    vehicle_type: "BIKE",
    availability: "Weekdays (Evenings 6 PM – 10 PM)",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await api.post("/community/volunteers", form);
      setSuccess(res.data.message);
      setForm((prev) => ({ ...prev, notes: "" }));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4 py-lg-5">
      {/* Intro Banner */}
      <section className="row align-items-center g-4 mb-5">
        <div className="col-lg-6">
          <span className="badge mm-badge-saffron rounded-pill px-3 py-1 mb-2">
            Volunteer Rescue Network
          </span>
          <h1 className="display-6 fw-bold mb-3">
            Be the Bridge Between Surplus Kitchens &amp; Local Shelters
          </h1>
          <p className="text-muted mb-3">
            Even 30 minutes a week on your motorbike, car, or on foot can carry fresh surplus meals
            a few kilometers across Hyderabad before the collection window closes.
          </p>
          <div className="alert alert-light border small mb-3">
            <i className="bi bi-info-circle text-primary me-1" />
            <strong>Community Coordination Notice:</strong> Volunteer handoffs are voluntary
            neighborhood assistance coordinated through MealMitar—not a commercial courier fleet
            (SRS FR-VOL-006).
          </div>
          {user?.role === "VOLUNTEER" ? (
            <Link to="/volunteer/dashboard" className="btn btn-mm-primary px-4">
              Open My Volunteer Handoff Queue &rarr;
            </Link>
          ) : (
            <Link to="/register?role=VOLUNTEER" className="btn btn-mm-primary px-4">
              Create Full Volunteer Login Account
            </Link>
          )}
        </div>

        <div className="col-lg-6">
          <div className="mm-photo-frame mm-ratio-16x10 rounded-4 shadow">
            <img
              src="/images/hero-rescue.jpg"
              alt="MealMitar volunteers organizing surplus meals in Hyderabad"
            />
          </div>
        </div>
      </section>

      {/* Why Volunteer Cards */}
      <section className="row g-4 mb-5">
        {[
          {
            icon: "bi-lightning-charge-fill",
            title: "Flexible Single-Pickup Shifts",
            body: "No rigid schedules—open the Handoff Queue whenever you are free and accept a single urgent pickup along your commute.",
          },
          {
            icon: "bi-arrow-repeat",
            title: "Adopt a Weekly Route",
            body: "Support recurring Friday langar, bakery closing, or shelter delivery windows in your own Hyderabad neighborhood.",
          },
          {
            icon: "bi-shield-check",
            title: "Responsible Handling & Dignity",
            body: "Keep food containers sealed during short local transits, verify 6-character handoff codes, and treat every recipient with warmth and respect.",
          },
        ].map((card) => (
          <div className="col-md-4" key={card.title}>
            <div className="mm-card mm-card-hover p-4 h-100">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3"
                style={{
                  width: 44,
                  height: 44,
                  backgroundColor: "var(--mm-saffron-soft)",
                  color: "var(--mm-saffron-hover)",
                }}
              >
                <i className={`bi ${card.icon} fs-5`} />
              </div>
              <h5 className="fw-bold mb-2">{card.title}</h5>
              <p className="small text-muted mb-0">{card.body}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Volunteer Registration Form */}
      <section className="row justify-content-center">
        <div className="col-lg-8">
          <div className="mm-card p-4 p-md-5">
            <h3 className="fw-bold mb-1">Volunteer Quick Registration</h3>
            <p className="text-muted small mb-4">
              Share your Hyderabad zone, vehicle type, and preferred availability to join our
              community volunteer roster.
            </p>

            {error && <div className="alert alert-danger small py-2">{error}</div>}
            {success && (
              <div className="alert alert-success small py-2">
                <i className="bi bi-check-circle-fill me-1" />
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Full Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.full_name}
                    onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="+92-300-1234567"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Hyderabad Area / Zone *</label>
                  <select
                    className="form-select"
                    value={form.hyderabad_zone}
                    onChange={(e) => setForm((f) => ({ ...f, hyderabad_zone: e.target.value }))}
                  >
                    {HYDERABAD_AREAS.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Vehicle Type *</label>
                  <select
                    className="form-select"
                    value={form.vehicle_type}
                    onChange={(e) => setForm((f) => ({ ...f, vehicle_type: e.target.value }))}
                  >
                    <option value="BIKE">Motorbike (Bike)</option>
                    <option value="CAR">Car / Van</option>
                    <option value="ON_FOOT">On-Foot (Neighborhood Walking)</option>
                  </select>
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold">Preferred Availability *</label>
                <select
                  className="form-select"
                  value={form.availability}
                  onChange={(e) => setForm((f) => ({ ...f, availability: e.target.value }))}
                >
                  <option value="Weekdays (Evenings 6 PM – 10 PM)">
                    Weekdays (Evenings 6 PM – 10 PM)
                  </option>
                  <option value="Weekends (Afternoon & Night Events)">
                    Weekends (Afternoon &amp; Night Events)
                  </option>
                  <option value="Fridays (Weekly Langar / Community Kitchens)">
                    Fridays (Weekly Langar / Community Kitchens)
                  </option>
                  <option value="Flexible / On-Demand Nearby Alerts">
                    Flexible / On-Demand Nearby Alerts
                  </option>
                </select>
              </div>

              <div className="mb-4">
                <label className="form-label small fw-semibold">Notes (optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Insulated bag availability, preferred radius, or campus affiliation..."
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <button type="submit" className="btn btn-mm-saffron px-4 py-2" disabled={submitting}>
                {submitting ? "Submitting..." : "Register as Volunteer"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
