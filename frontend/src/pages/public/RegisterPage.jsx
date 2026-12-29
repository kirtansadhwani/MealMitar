import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getHomePathForRole } from "../../components/layout/ProtectedRoute";
import { extractErrorMessage } from "../../services/api";
import { HYDERABAD_AREAS } from "../../services/geocoding";

const VALID_ROLES = new Set(["DONOR", "RECIPIENT", "NGO", "VOLUNTEER"]);

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRoleParam = (searchParams.get("role") || "DONOR").toUpperCase();
  const initialRole = VALID_ROLES.has(initialRoleParam) ? initialRoleParam : "DONOR";

  const [form, setForm] = useState({
    role: initialRole,
    full_name: "",
    email: "",
    password: "",
    phone: "",
    donor_type: "INDIVIDUAL",
    business_name: "",
    organization_name: "",
    registration_number: "",
    organization_type: "NGO",
    intake_capacity: initialRole === "NGO" ? 50 : 5,
    areaIndex: "0",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "role") {
        next.intake_capacity = value === "NGO" ? 50 : 5;
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    const area = HYDERABAD_AREAS[Number(form.areaIndex)] || HYDERABAD_AREAS[0];
    const payload = {
      role: form.role,
      full_name: form.full_name,
      email: form.email,
      password: form.password,
      phone: form.phone,
      default_address: `${area.name}, Hyderabad`,
      default_lat: area.lat,
      default_lng: area.lng,
      intake_capacity: Number(form.intake_capacity) || 5,
    };

    if (form.role === "DONOR") {
      payload.donor_type = form.donor_type;
      if (form.donor_type === "COMMERCIAL") {
        payload.business_name = form.business_name;
      }
    } else if (form.role === "NGO") {
      payload.organization_name = form.organization_name;
      payload.registration_number = form.registration_number;
      payload.organization_type = form.organization_type;
    }

    try {
      const user = await register(payload);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-7">
          <div className="mm-card p-4 p-md-5">
            <h2 className="fw-bold mb-1">Join MealMitar</h2>
            <p className="text-muted small mb-4">
              Choose your role in Hyderabad&apos;s surplus food redistribution network.
            </p>

            {error && <div className="alert alert-danger small py-2">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Select Account Role *</label>
                <div className="row g-2">
                  {[
                    { value: "DONOR", label: "Donor", desc: "Share surplus food" },
                    { value: "RECIPIENT", label: "Recipient", desc: "Claim nearby meals" },
                    { value: "NGO", label: "NGO / Shelter", desc: "Bulk verified claims" },
                    { value: "VOLUNTEER", label: "Volunteer", desc: "Local handoff help" },
                  ].map((r) => (
                    <div className="col-6 col-md-3" key={r.value}>
                      <button
                        type="button"
                        className={`w-100 text-start p-2 rounded-3 border ${
                          form.role === r.value
                            ? "border-success bg-success bg-opacity-10 text-success"
                            : "bg-white text-dark"
                        }`}
                        onClick={() => handleChange("role", r.value)}
                      >
                        <div className="fw-bold small">{r.label}</div>
                        <div className="text-muted" style={{ fontSize: "0.72rem" }}>
                          {r.desc}
                        </div>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Full Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.full_name}
                    onChange={(e) => handleChange("full_name", e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Phone Number *</label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="+92-300-1234567"
                    value={form.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Email Address *</label>
                  <input
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Password (min 8 chars) *</label>
                  <input
                    type="password"
                    className="form-control"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Primary Hyderabad Area</label>
                  <select
                    className="form-select"
                    value={form.areaIndex}
                    onChange={(e) => handleChange("areaIndex", e.target.value)}
                  >
                    {HYDERABAD_AREAS.map((area, idx) => (
                      <option value={idx} key={area.name}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                </div>

                {(form.role === "RECIPIENT" || form.role === "NGO") && (
                  <div className="col-md-6">
                    <label className="form-label fw-semibold small">
                      Typical Intake Capacity (Servings)
                    </label>
                    <input
                      type="number"
                      className="form-control"
                      min={1}
                      max={2000}
                      value={form.intake_capacity}
                      onChange={(e) => handleChange("intake_capacity", e.target.value)}
                    />
                  </div>
                )}
              </div>

              {form.role === "DONOR" && (
                <div className="p-3 rounded-3 bg-light border mb-3">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small">Donor Type</label>
                      <select
                        className="form-select"
                        value={form.donor_type}
                        onChange={(e) => handleChange("donor_type", e.target.value)}
                      >
                        <option value="INDIVIDUAL">Individual / Household</option>
                        <option value="COMMERCIAL">
                          Commercial (Restaurant, Bakery, Canteen, Hall)
                        </option>
                      </select>
                    </div>
                    {form.donor_type === "COMMERCIAL" && (
                      <div className="col-md-6">
                        <label className="form-label fw-semibold small">Business / Venue Name</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g., Sindh Spice Kitchen"
                          value={form.business_name}
                          onChange={(e) => handleChange("business_name", e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {form.role === "NGO" && (
                <div className="p-3 rounded-3 bg-light border mb-3">
                  <div className="small text-primary fw-semibold mb-2">
                    <i className="bi bi-info-circle me-1" />
                    NGOs must upload registration documents for Admin approval before bulk claims
                    (20+ servings) are unlocked.
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small">Organization Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={form.organization_name}
                        onChange={(e) => handleChange("organization_name", e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small">
                        Registration Number *
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g., SINDH-SWD-2024-..."
                        value={form.registration_number}
                        onChange={(e) => handleChange("registration_number", e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small">Organization Type</label>
                      <select
                        className="form-select"
                        value={form.organization_type}
                        onChange={(e) => handleChange("organization_type", e.target.value)}
                      >
                        <option value="NGO">NGO</option>
                        <option value="CHARITY">Charity</option>
                        <option value="SHELTER">Welfare Shelter</option>
                        <option value="ORPHANAGE">Orphanage</option>
                        <option value="SOUP_KITCHEN">Community Kitchen</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-mm-primary w-100 py-2"
                disabled={submitting}
              >
                {submitting ? "Creating account..." : "Create MealMitar Account"}
              </button>
            </form>

            <p className="text-center small text-muted mt-3 mb-0">
              Already registered?{" "}
              <Link to="/login" className="fw-semibold text-success text-decoration-none">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
