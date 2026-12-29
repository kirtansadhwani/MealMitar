import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api, { extractErrorMessage } from "../../services/api";
import { HYDERABAD_AREAS } from "../../services/geocoding";
import {
  computeRecommendedDeadline,
  formatLocalInputValue,
} from "../../utils/expiryUtils";

/**
 * Global Interactive Donate Food Modal accessible from any page via the Navbar button.
 */
export default function DonateFoodModal({ open, onClose, onPublished }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [form, setForm] = useState({
    title: "",
    category_id: "",
    quantity_value: "15",
    quantity_unit: "PACKS",
    dietary_type: "VEG",
    schedule_type: "INSTANT",
    recurrence_pattern: "",
    food_condition: "FRESHLY_COOKED",
    areaIndex: "0",
    pickup_address: "Radha Krishna ISKCON Center, Hirabad, Hyderabad",
    prepared_at_local: formatLocalInputValue(new Date()),
    collection_deadline_local: computeRecommendedDeadline("Cooked Meals").deadlineLocal,
    pickup_instructions: "",
    safety_declaration_accepted: false,
  });
  const [shelfLifeHint, setShelfLifeHint] = useState("Auto-set: +3h collection window for Cooked Meals");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    api
      .get("/categories")
      .then((res) => {
        const cats = res.data.categories || [];
        setCategories(cats);
        if (cats.length > 0 && !form.category_id) {
          setForm((prev) => ({ ...prev, category_id: String(cats[0].category_id) }));
        }
      })
      .catch(() => {});
  }, [open, form.category_id]);

  if (!open) return null;

  const isDonor = user?.role === "DONOR";

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (!form.safety_declaration_accepted) {
      setError("Please confirm the food accuracy and handling declaration.");
      return;
    }

    setSubmitting(true);
    try {
      let uploadedImageUrl = null;
      if (photoFile) {
        const fd = new FormData();
        fd.append("photo", photoFile);
        const uploadRes = await api.post("/listings/upload-photo", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        uploadedImageUrl = uploadRes.data.image_url;
      }

      const area = HYDERABAD_AREAS[Number(form.areaIndex)] || HYDERABAD_AREAS[0];
      await api.post("/listings", {
        title: form.title,
        category_id: Number(form.category_id),
        quantity_value: Number(form.quantity_value),
        quantity_unit: form.quantity_unit,
        dietary_type: form.dietary_type,
        schedule_type: form.schedule_type,
        recurrence_pattern:
          form.schedule_type === "RECURRING" ? form.recurrence_pattern : null,
        food_condition: form.food_condition,
        pickup_address: form.pickup_address,
        pickup_lat: area.lat,
        pickup_lng: area.lng,
        pickup_instructions: form.pickup_instructions,
        prepared_at: form.prepared_at_local
          ? new Date(form.prepared_at_local).toISOString()
          : null,
        collection_deadline: new Date(form.collection_deadline_local).toISOString(),
        image_url: uploadedImageUrl,
        safety_declaration_accepted: true,
      });

      setSuccessMsg("Surplus food listing published! Nearby recipients in Hyderabad have been notified.");
      if (onPublished) onPublished();
      setTimeout(() => {
        onClose();
        navigate("/donor/dashboard");
      }, 1100);
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to publish listing."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: "rgba(15, 63, 43, 0.58)", zIndex: 1060 }}
    >
      <div className="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
          <div
            className="modal-header text-white border-0"
            style={{ background: "linear-gradient(135deg, #0f3f2b 0%, #1b6b4a 100%)" }}
          >
            <div>
              <h5 className="modal-title fw-bold text-white mb-0">
                <i className="bi bi-box2-heart-fill text-warning me-2" />
                Donate Surplus Food
              </h5>
              <div className="small text-white-50">
                Publish edible surplus across Hyderabad in under 60 seconds
              </div>
            </div>
            <button type="button" className="btn-close btn-close-white" onClick={onClose} />
          </div>

          <div className="modal-body p-4">
            {!isDonor ? (
              <div className="text-center py-4">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                  style={{ width: 64, height: 64, backgroundColor: "var(--mm-saffron-soft)" }}
                >
                  <i className="bi bi-person-heart fs-2" style={{ color: "var(--mm-saffron-hover)" }} />
                </div>
                <h5 className="fw-bold mb-2">
                  {user ? "Donor Account Required to Publish Listings" : "Sign In or Register as a Donor"}
                </h5>
                <p className="text-muted small mx-auto mb-4" style={{ maxWidth: 460 }}>
                  To keep Hyderabad&apos;s food rescue network accountable, surplus food listings
                  are published by authenticated individual, commercial, or community-kitchen donor
                  accounts.
                </p>
                <div className="d-flex justify-content-center flex-wrap gap-2">
                  <Link
                    to="/register?role=DONOR"
                    className="btn btn-mm-saffron px-4"
                    onClick={onClose}
                  >
                    Register as a Donor
                  </Link>
                  {!user && (
                    <Link to="/login" className="btn btn-mm-outline px-4" onClick={onClose}>
                      Sign In
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {error && <div className="alert alert-danger small py-2">{error}</div>}
                {successMsg && <div className="alert alert-success small py-2">{successMsg}</div>}

                {/* Schedule Toggle */}
                <div className="btn-group w-100 mb-3" role="group">
                  <button
                    type="button"
                    className={`btn btn-sm ${
                      form.schedule_type === "INSTANT" ? "btn-mm-primary" : "btn-outline-secondary"
                    }`}
                    onClick={() => setForm((f) => ({ ...f, schedule_type: "INSTANT" }))}
                  >
                    <i className="bi bi-lightning-charge-fill me-1" /> Instant Surplus
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${
                      form.schedule_type === "RECURRING" ? "btn-mm-saffron" : "btn-outline-secondary"
                    }`}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        schedule_type: "RECURRING",
                        recurrence_pattern:
                          f.recurrence_pattern || "Every Friday · 2:00 PM – 4:00 PM",
                      }))
                    }
                  >
                    <i className="bi bi-arrow-repeat me-1" /> Scheduled Recurring
                  </button>
                </div>

                {form.schedule_type === "RECURRING" && (
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Recurring Schedule Window *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g., Every Friday · 2:00 PM – 4:00 PM (Weekly Langar)"
                      value={form.recurrence_pattern}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, recurrence_pattern: e.target.value }))
                      }
                      required
                    />
                  </div>
                )}

                <div className="row g-3 mb-3">
                  <div className="col-md-7">
                    <label className="form-label small fw-semibold">Food Title *</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g., 40 Fresh Daal-Chawal Packs"
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-5">
                    <label className="form-label small fw-semibold">Dietary Tag *</label>
                    <select
                      className="form-select form-select-sm"
                      value={form.dietary_type}
                      onChange={(e) => setForm((f) => ({ ...f, dietary_type: e.target.value }))}
                    >
                      <option value="VEG">Vegetarian (Veg)</option>
                      <option value="NON_VEG">Non-Vegetarian (Non-Veg)</option>
                      <option value="MIXED">Mixed</option>
                    </select>
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Category *</label>
                    <select
                      className="form-select form-select-sm"
                      value={form.category_id}
                      onChange={(e) => {
                        const cid = e.target.value;
                        const catObj = categories.find((c) => String(c.category_id) === cid);
                        const calc = computeRecommendedDeadline(
                          catObj?.name,
                          form.prepared_at_local
                        );
                        setShelfLifeHint(
                          `Auto-set: +${calc.shelfLifeHours}h collection window for ${
                            catObj?.name || "selected category"
                          }`
                        );
                        setForm((f) => ({
                          ...f,
                          category_id: cid,
                          collection_deadline_local: calc.deadlineLocal,
                        }));
                      }}
                      required
                    >
                      {categories.map((c) => (
                        <option key={c.category_id} value={c.category_id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Quantity *</label>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      className="form-control form-control-sm"
                      value={form.quantity_value}
                      onChange={(e) => setForm((f) => ({ ...f, quantity_value: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Unit *</label>
                    <select
                      className="form-select form-select-sm"
                      value={form.quantity_unit}
                      onChange={(e) => setForm((f) => ({ ...f, quantity_unit: e.target.value }))}
                    >
                      <option value="PACKS">Meal Packs / Boxes</option>
                      <option value="SERVINGS">Servings</option>
                      <option value="TRAYS">Catering Trays</option>
                      <option value="KG">Kilograms (kg)</option>
                    </select>
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Hyderabad Zone *</label>
                    <select
                      className="form-select form-select-sm"
                      value={form.areaIndex}
                      onChange={(e) => {
                        const idx = e.target.value;
                        const area = HYDERABAD_AREAS[Number(idx)];
                        setForm((f) => ({
                          ...f,
                          areaIndex: idx,
                          pickup_address: area ? `${area.name}, Hyderabad` : f.pickup_address,
                        }));
                      }}
                    >
                      {HYDERABAD_AREAS.map((a, idx) => (
                        <option key={a.name} value={idx}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Time Prepared *</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={form.prepared_at_local}
                      onChange={(e) => {
                        const prepVal = e.target.value;
                        const catObj = categories.find(
                          (c) => String(c.category_id) === form.category_id
                        );
                        const calc = computeRecommendedDeadline(catObj?.name, prepVal);
                        setShelfLifeHint(
                          `Auto-set: +${calc.shelfLifeHours}h collection window from Time Prepared`
                        );
                        setForm((f) => ({
                          ...f,
                          prepared_at_local: prepVal,
                          collection_deadline_local: calc.deadlineLocal,
                        }));
                      }}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Collection Deadline *</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={form.collection_deadline_local}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, collection_deadline_local: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
                {shelfLifeHint && (
                  <div className="small text-success mb-3">
                    <i className="bi bi-stopwatch me-1" />
                    {shelfLifeHint} (expired listings auto-lock)
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label small fw-semibold">Exact Pickup Address *</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={form.pickup_address}
                    onChange={(e) => setForm((f) => ({ ...f, pickup_address: e.target.value }))}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-semibold">
                    Food Photo Upload (optional — PNG, JPG, WEBP)
                  </label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="form-control form-control-sm"
                    onChange={handlePhotoSelect}
                  />
                  {photoPreview && (
                    <img
                      src={photoPreview}
                      alt="Food preview"
                      className="mt-2 rounded-3 border"
                      style={{ height: 96, width: 140, objectFit: "cover" }}
                    />
                  )}
                </div>

                <div className="form-check p-2 px-3 rounded-3 bg-light border mb-3">
                  <input
                    className="form-check-input ms-0 me-2"
                    type="checkbox"
                    id="mmModalSafety"
                    checked={form.safety_declaration_accepted}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, safety_declaration_accepted: e.target.checked }))
                    }
                    required
                  />
                  <label className="form-check-label small" htmlFor="mmModalSafety">
                    I confirm these food details are accurate, offered free of charge, and understand
                    MealMitar coordinates handoffs only without physically inspecting food.
                  </label>
                </div>

                <div className="d-flex justify-content-between align-items-center">
                  <Link
                    to="/donor/new"
                    className="small text-success fw-semibold text-decoration-none"
                    onClick={onClose}
                  >
                    Need exact map pin picker? Open full form &rarr;
                  </Link>
                  <button
                    type="submit"
                    className="btn btn-mm-saffron px-4"
                    disabled={submitting}
                  >
                    {submitting ? "Publishing..." : "Publish Surplus Now"}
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
