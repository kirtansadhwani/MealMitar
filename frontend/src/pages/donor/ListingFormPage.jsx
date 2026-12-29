import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api, { extractErrorMessage } from "../../services/api";
import { HYDERABAD_CENTER } from "../../services/geocoding";
import LocationPickerMap from "../../components/map/LocationPickerMap";

function addHoursIsoLocal(hours) {
  const dt = new Date(Date.now() + hours * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export default function ListingFormPage() {
  const { listingId } = useParams();
  const isEdit = Boolean(listingId);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    title: "",
    category_id: "",
    description: "",
    quantity_value: "10",
    quantity_unit: "SERVINGS",
    food_condition: "FRESHLY_COOKED",
    schedule_type: "INSTANT",
    recurrence_pattern: "",
    is_bulk: false,
    pickup_address: user?.default_address || "Latifabad, Hyderabad",
    pickup_lat: user?.default_lat || HYDERABAD_CENTER.lat,
    pickup_lng: user?.default_lng || HYDERABAD_CENTER.lng,
    pickup_instructions: "",
    collection_deadline_local: addHoursIsoLocal(2),
    safety_declaration_accepted: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/categories").then((res) => {
      const cats = res.data.categories || [];
      setCategories(cats);
      if (cats.length > 0 && !isEdit) {
        setForm((prev) => ({ ...prev, category_id: String(cats[0].category_id) }));
      }
    });
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/listings/${listingId}`)
      .then((res) => {
        const l = res.data.listing;
        const dt = new Date(l.collection_deadline);
        const pad = (n) => String(n).padStart(2, "0");
        const localStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(
          dt.getDate()
        )}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;

        setForm({
          title: l.title,
          category_id: String(l.category_id),
          description: l.description || "",
          quantity_value: String(l.quantity_value),
          quantity_unit: l.quantity_unit,
          food_condition: l.food_condition,
          schedule_type: l.schedule_type || "INSTANT",
          recurrence_pattern: l.recurrence_pattern || "",
          is_bulk: Boolean(l.is_bulk),
          pickup_address: l.pickup_address,
          pickup_lat: l.pickup_lat,
          pickup_lng: l.pickup_lng,
          pickup_instructions: l.pickup_instructions || "",
          collection_deadline_local: localStr,
          safety_declaration_accepted: true,
        });
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, [isEdit, listingId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.safety_declaration_accepted) {
      setError("Please accept the donor food accuracy & handling declaration.");
      return;
    }

    setSubmitting(true);
    const payload = {
      title: form.title,
      category_id: Number(form.category_id),
      description: form.description,
      quantity_value: Number(form.quantity_value),
      quantity_unit: form.quantity_unit,
      food_condition: form.food_condition,
      schedule_type: form.schedule_type,
      recurrence_pattern:
        form.schedule_type === "RECURRING" ? form.recurrence_pattern : null,
      is_bulk: form.is_bulk,
      pickup_address: form.pickup_address,
      pickup_lat: Number(form.pickup_lat),
      pickup_lng: Number(form.pickup_lng),
      pickup_instructions: form.pickup_instructions,
      collection_deadline: new Date(form.collection_deadline_local).toISOString(),
      safety_declaration_accepted: form.safety_declaration_accepted,
    };

    try {
      if (isEdit) {
        await api.patch(`/listings/${listingId}`, payload);
      } else {
        await api.post("/listings", payload);
      }
      navigate("/donor/dashboard");
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to save listing."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <div className="mm-card p-4">
            <h3 className="fw-bold mb-1">
              {isEdit ? "Edit Surplus Food Listing" : "Post Surplus Food"}
            </h3>
            <p className="text-muted small mb-4">
              Quick under-2-minute workflow. Nearby recipients and verified NGOs receive an in-app
              alert immediately upon publishing.
            </p>

            {error && <div className="alert alert-danger small py-2">{error}</div>}

            <form onSubmit={handleSubmit}>
              {/* One-Time Instant vs Scheduled Recurring Surplus Toggle */}
              <div className="mb-3">
                <label className="form-label fw-semibold small">Rescue Schedule Type *</label>
                <div className="row g-2">
                  <div className="col-md-6">
                    <button
                      type="button"
                      className={`w-100 text-start p-3 rounded-3 border ${
                        form.schedule_type === "INSTANT"
                          ? "border-success bg-success bg-opacity-10"
                          : "bg-white"
                      }`}
                      onClick={() =>
                        setForm((f) => ({ ...f, schedule_type: "INSTANT", recurrence_pattern: "" }))
                      }
                    >
                      <div className="fw-bold small text-success">
                        <i className="bi bi-lightning-charge-fill me-1" />
                        Instant Surplus (One-Time)
                      </div>
                      <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                        Leftover wedding trays, restaurant closing meals, or same-day bakery packs.
                      </div>
                    </button>
                  </div>
                  <div className="col-md-6">
                    <button
                      type="button"
                      className={`w-100 text-start p-3 rounded-3 border ${
                        form.schedule_type === "RECURRING"
                          ? "border-warning bg-warning bg-opacity-10"
                          : "bg-white"
                      }`}
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          schedule_type: "RECURRING",
                          recurrence_pattern:
                            f.recurrence_pattern || "Every Friday · 2:00 PM – 4:00 PM (Weekly Langar)",
                        }))
                      }
                    >
                      <div className="fw-bold small" style={{ color: "var(--mm-saffron-hover)" }}>
                        <i className="bi bi-arrow-repeat me-1" />
                        Scheduled Recurring Surplus
                      </div>
                      <div className="text-muted" style={{ fontSize: "0.78rem" }}>
                        Weekly langar, prasad distribution windows, or daily canteen schedules.
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {form.schedule_type === "RECURRING" && (
                <div className="p-3 rounded-3 mb-3 border" style={{ backgroundColor: "var(--mm-saffron-soft)" }}>
                  <label className="form-label fw-semibold small">
                    Recurring Distribution Window *
                  </label>
                  <div className="d-flex flex-wrap gap-1 mb-2">
                    {[
                      "Every Friday · 2:00 PM – 4:00 PM (Weekly Langar)",
                      "Every Sunday · 1:00 PM – 3:00 PM (Prasad / Community Meal)",
                      "Daily · 9:30 PM – 10:30 PM (Bakery Closing)",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="btn btn-sm btn-light border py-0 px-2"
                        style={{ fontSize: "0.75rem" }}
                        onClick={() => setForm((f) => ({ ...f, recurrence_pattern: preset }))}
                      >
                        {preset.split(" (")[0]}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g., Every Friday · 2:00 PM – 4:00 PM"
                    value={form.recurrence_pattern}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, recurrence_pattern: e.target.value }))
                    }
                    required
                  />
                </div>
              )}

              <div className="mb-3">
                <label className="form-label fw-semibold small">Food Title *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., Fresh Chicken Biryani Boxes / Surplus Naan & Bread"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  required
                />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Food Category *</label>
                  <select
                    className="form-select"
                    value={form.category_id}
                    onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
                    required
                  >
                    {categories.map((c) => (
                      <option value={c.category_id} key={c.category_id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Food Condition *</label>
                  <select
                    className="form-select"
                    value={form.food_condition}
                    onChange={(e) => setForm((f) => ({ ...f, food_condition: e.target.value }))}
                  >
                    <option value="FRESHLY_COOKED">Freshly Cooked</option>
                    <option value="PACKAGED_SEALED">Packaged &amp; Sealed</option>
                    <option value="BAKERY_DAY_OLD">Bakery (Same/Next Day)</option>
                    <option value="REFRIGERATED">Refrigerated</option>
                    <option value="RAW_PRODUCE">Raw / Fresh Produce</option>
                  </select>
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-4">
                  <label className="form-label fw-semibold small">Quantity *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    className="form-control"
                    value={form.quantity_value}
                    onChange={(e) => setForm((f) => ({ ...f, quantity_value: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold small">Unit *</label>
                  <select
                    className="form-select"
                    value={form.quantity_unit}
                    onChange={(e) => setForm((f) => ({ ...f, quantity_unit: e.target.value }))}
                  >
                    <option value="SERVINGS">Servings</option>
                    <option value="PACKS">Packs / Boxes</option>
                    <option value="KG">Kilograms (kg)</option>
                    <option value="TRAYS">Catering Trays (~10 servings each)</option>
                  </select>
                </div>
                <div className="col-md-4 d-flex align-items-end">
                  <div className="form-check mb-2">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="mmIsBulk"
                      checked={form.is_bulk}
                      onChange={(e) => setForm((f) => ({ ...f, is_bulk: e.target.checked }))}
                    />
                    <label className="form-check-label small" htmlFor="mmIsBulk">
                      Restrict to Verified NGOs (auto-enabled at 20+ servings)
                    </label>
                  </div>
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold small">Collection Deadline (TTL) *</label>
                <div className="d-flex flex-wrap gap-2 mb-2">
                  {[1, 2, 4, 6].map((hrs) => (
                    <button
                      type="button"
                      key={hrs}
                      className="btn btn-sm btn-outline-success"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          collection_deadline_local: addHoursIsoLocal(hrs),
                        }))
                      }
                    >
                      +{hrs} hr{hrs > 1 ? "s" : ""}
                    </button>
                  ))}
                </div>
                <input
                  type="datetime-local"
                  className="form-control"
                  value={form.collection_deadline_local}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, collection_deadline_local: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold small">Notes / Allergens (optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Ingredients, packaging notes, or container requirements..."
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold small">Pickup Address &amp; Map Pin *</label>
                <input
                  type="text"
                  className="form-control mb-2"
                  value={form.pickup_address}
                  onChange={(e) => setForm((f) => ({ ...f, pickup_address: e.target.value }))}
                  required
                />
                <LocationPickerMap
                  lat={form.pickup_lat}
                  lng={form.pickup_lng}
                  address={form.pickup_address}
                  onLocationChange={(loc) =>
                    setForm((f) => ({
                      ...f,
                      pickup_lat: loc.lat,
                      pickup_lng: loc.lng,
                      pickup_address: loc.address,
                    }))
                  }
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold small">
                  Private Pickup Instructions (shown only after a confirmed claim)
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., Rear kitchen entrance, ask for manager"
                  value={form.pickup_instructions}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, pickup_instructions: e.target.value }))
                  }
                />
              </div>

              <div className="form-check p-3 rounded-3 bg-light border mb-4">
                <input
                  className="form-check-input ms-0 me-2"
                  type="checkbox"
                  id="mmSafetyDeclaration"
                  checked={form.safety_declaration_accepted}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      safety_declaration_accepted: e.target.checked,
                    }))
                  }
                  required
                />
                <label className="form-check-label small" htmlFor="mmSafetyDeclaration">
                  I confirm these food details are truthful, the food is offered strictly free of
                  charge (no sale), and I understand MealMitar does not inspect or certify food
                  safety (SRS Section 5.2 &amp; BR-010).
                </label>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => navigate("/donor/dashboard")}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-mm-primary px-4" disabled={submitting}>
                  {submitting
                    ? "Publishing..."
                    : isEdit
                      ? "Save Changes"
                      : "Publish Surplus Listing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
