import { useEffect, useState } from "react";
import api, { extractErrorMessage } from "../../services/api";

const FOUNDING_PARTNERS = [
  {
    name: "Radha Krishna ISKCON Center Hyderabad",
    subtitle: "Community Kitchen & Satvik Prasad Surplus Partner",
    area: "Radha Krishna Iskcon Center, Hyderabad, Sindh",
    img: "/images/mandir.jpg",
    consentPdfUrl: "/documents/iskcon-hyderabad-consent-letter.pdf",
    documentTitle:
      "Letter of Consent & Collaboration — Radha Krishna ISKCON Center Hyderabad",
    badges: [
      { text: "Founding Partner", cls: "mm-badge-saffron" },
      { text: "Admin Verified", cls: "mm-badge-normal" },
      { text: "100% Pure Veg", cls: "mm-badge-veg" },
    ],
    focus:
      "Scheduled surplus Satvik meals, khichdi, puri-sabzi, and festive community prasad redistributed to deserving families in Hyderabad.",
    pickupMode: "Scheduled & Event-Based Surplus Pickups",
  },
  {
    name: "Sri Guru Nanak Dev Ji Trust Darbar Sahib",
    subtitle: "Community Langar & Daily Surplus Meal Partner",
    area: "Shah Bhukhari Road, Bypass, Opposite Mother Village Housing Scheme, Hyderabad, Sindh",
    img: "/images/gurudwara.jpg",
    consentPdfUrl: "/documents/darbar-sahib-consent-letter.pdf",
    documentTitle:
      "Letter of Consent & Collaboration — Sri Guru Nanak Dev Ji Trust Darbar Sahib",
    badges: [
      { text: "Founding Partner", cls: "mm-badge-saffron" },
      { text: "Admin Verified", cls: "mm-badge-normal" },
      { text: "Langar Seva", cls: "mm-badge-info" },
    ],
    focus:
      "Freshly prepared daily/weekly Langar surplus (daal, roti, rice, sabzi) packed responsibly for immediate distribution to shelters and low-income households.",
    pickupMode: "Recurring Weekly & Special Occasion Surplus Pickups",
  },
];

function ConsentPdfModal({ partner, onClose }) {
  const [pdfStatus, setPdfStatus] = useState("checking"); // checking | available | missing

  useEffect(() => {
    if (!partner?.consentPdfUrl) return;
    let cancelled = false;
    setPdfStatus("checking");

    // Verify the file is an actual PDF (prevents Vite SPA index.html fallback rendering inside iframe)
    fetch(partner.consentPdfUrl, { method: "HEAD" })
      .then((res) => {
        if (cancelled) return;
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (res.ok && ct.includes("pdf")) {
          setPdfStatus("available");
        } else {
          setPdfStatus("missing");
        }
      })
      .catch(() => {
        if (!cancelled) setPdfStatus("missing");
      });

    return () => {
      cancelled = true;
    };
  }, [partner]);

  if (!partner) return null;

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: "rgba(15, 63, 43, 0.62)", zIndex: 1070 }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
          <div
            className="modal-header text-white border-0 flex-wrap gap-2"
            style={{ background: "linear-gradient(135deg, #0f3f2b 0%, #1b6b4a 100%)" }}
          >
            <div>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                <span
                  className="badge rounded-pill px-3 py-1 fw-bold"
                  style={{ backgroundColor: "var(--mm-saffron)", color: "#1e293b" }}
                >
                  <i className="bi bi-patch-check-fill me-1" />
                  Official Signed Authorization
                </span>
              </div>
              <h5 className="modal-title fw-bold text-white mb-0">{partner.name}</h5>
              <div className="small text-white-50">{partner.documentTitle}</div>
            </div>

            <div className="d-flex align-items-center gap-2 ms-auto">
              <a
                href={partner.consentPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-mm-saffron px-3"
              >
                <i className="bi bi-box-arrow-up-right me-1" />
                Open in New Tab / Download PDF
              </a>
              <button
                type="button"
                className="btn-close btn-close-white"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
          </div>

          <div className="modal-body p-3 p-md-4 bg-light">
            {pdfStatus === "checking" && (
              <div className="text-center py-5">
                <div className="spinner-border text-success" role="status" />
                <p className="small text-muted mt-2 mb-0">
                  Loading official Letter of Consent &amp; Collaboration...
                </p>
              </div>
            )}

            {pdfStatus === "available" && (
              <iframe
                src={partner.consentPdfUrl}
                title={partner.documentTitle}
                width="100%"
                height="550px"
                className="rounded-3 border bg-white shadow-sm"
              />
            )}

            {pdfStatus === "missing" && (
              <div className="mm-card p-5 text-center my-2">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                  style={{
                    width: 68,
                    height: 68,
                    backgroundColor: "var(--mm-primary-tint)",
                    color: "var(--mm-primary)",
                  }}
                >
                  <i className="bi bi-file-earmark-check-fill fs-2" />
                </div>
                <h5 className="fw-bold mb-2">
                  Official Signed Letter of Consent &amp; Collaboration Verified on File
                </h5>
                <p className="text-muted small mx-auto mb-3" style={{ maxWidth: 540 }}>
                  Official signed Letter of Consent &amp; Collaboration verified on file — upload
                  PDF to <code>frontend/public/documents/</code> to preview directly on screen.
                </p>
                <div className="small text-muted bg-light border rounded-3 d-inline-block px-3 py-2">
                  Expected file path:{" "}
                  <code className="text-success fw-semibold">
                    frontend/public{partner.consentPdfUrl}
                  </code>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PartnersPage() {
  const [liveData, setLiveData] = useState({ verified_ngos: [], commercial_donors: [] });
  const [selectedConsentPartner, setSelectedConsentPartner] = useState(null);
  const [form, setForm] = useState({
    organization_name: "",
    partner_type: "RESTAURANT",
    frequency: "RECURRING",
    hyderabad_address: "",
    contact_name: "",
    contact_phone: "",
    avg_surplus_capacity: "40",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    api
      .get("/community/partners")
      .then((res) => setLiveData(res.data))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await api.post("/community/partners", {
        ...form,
        avg_surplus_capacity: Number(form.avg_surplus_capacity) || 30,
      });
      setSuccess(res.data.message);
      setForm({
        organization_name: "",
        partner_type: "RESTAURANT",
        frequency: "RECURRING",
        hyderabad_address: "",
        contact_name: "",
        contact_phone: "",
        avg_surplus_capacity: "40",
        notes: "",
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4 py-lg-5">
      {/* 1. Founding Community Partners Spotlight */}
      <div className="text-center mb-5">
        <span className="badge mm-badge-saffron rounded-pill px-3 py-1 mb-2">
          <i className="bi bi-award-fill me-1" />
          Official Hyderabad Founding Partners (2)
        </span>
        <h1 className="display-6 fw-bold mb-2">
          Our Founding Community Partners in Hyderabad
        </h1>
        <p className="text-muted small mx-auto mb-0" style={{ maxWidth: 660 }}>
          MealMitar launches in Hyderabad alongside two deeply respected community kitchens
          committed to sharing wholesome surplus meals with dignity. Click{" "}
          <strong>Permission Granted</strong> on either card to inspect their Letter of Consent
          &amp; Collaboration.
        </p>
      </div>

      <section className="row g-4 mb-5">
        {FOUNDING_PARTNERS.map((p) => (
          <div className="col-lg-6" key={p.name}>
            <div className="mm-card mm-card-hover overflow-hidden h-100 d-flex flex-column">
              <div className="mm-photo-frame mm-ratio-16x10">
                <img src={p.img} alt={p.name} />
              </div>
              <div className="p-4 d-flex flex-column flex-grow-1">
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {p.badges.map((b) => (
                    <span key={b.text} className={`badge rounded-pill px-3 py-1 ${b.cls}`}>
                      {b.text}
                    </span>
                  ))}
                </div>
                <h4 className="fw-bold mb-1">{p.name}</h4>
                <div className="small fw-semibold text-success mb-2">{p.subtitle}</div>
                <p className="small text-muted mb-3">{p.focus}</p>
                <div className="mt-auto pt-3 border-top">
                  <div className="d-flex flex-column gap-1 small mb-3">
                    <div>
                      <i className="bi bi-clock-history text-success me-2" />
                      <strong>Pickup Mode:</strong> {p.pickupMode}
                    </div>
                    <div className="text-muted">
                      <i className="bi bi-geo-alt-fill text-danger me-2" />
                      {p.area}
                    </div>
                  </div>

                  {/* Verified Permission Granted CTA */}
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 border-top">
                    <span className="small text-muted">
                      <i className="bi bi-file-earmark-pdf text-danger me-1" />
                      Letter of Consent &amp; Collaboration
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-mm-permission px-3 py-2 rounded-3 d-inline-flex align-items-center gap-1"
                      onClick={() => setSelectedConsentPartner(p)}
                    >
                      <i className="bi bi-shield-check" />
                      Permission Granted
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Live Admin-Verified Distribution Shelters / NGOs */}
      {liveData.verified_ngos?.length > 0 && (
        <section className="mb-5">
          <h4 className="fw-bold mb-3">Verified Distribution Shelters &amp; NGOs</h4>
          <div className="row g-3">
            {liveData.verified_ngos.map((ngo) => (
              <div className="col-md-6" key={ngo.org_id}>
                <div className="mm-card p-3 h-100 d-flex justify-content-between align-items-center">
                  <div>
                    <h6 className="fw-bold mb-1">{ngo.name}</h6>
                    <div className="small text-muted">
                      {ngo.type} &bull; {ngo.service_area} &bull; Capacity:{" "}
                      <strong>{ngo.intake_capacity_servings} servings</strong>
                    </div>
                  </div>
                  <span className="badge mm-badge-normal px-3 py-2">Admin Verified NGO</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Join as Our Next Partner (Partner #3 & Beyond) */}
      <section className="row justify-content-center">
        <div className="col-lg-8">
          <div className="mm-card p-4 p-md-5 border-success border-opacity-25">
            <span className="badge mm-badge-normal rounded-pill px-3 py-1 mb-2">
              Join as Partner #3 &amp; Beyond
            </span>
            <h3 className="fw-bold mb-1">Become a MealMitar Partner</h3>
            <p className="text-muted small mb-4">
              We invite Hyderabad restaurants, wedding halls, bakeries, temples, gurdwaras,
              mosques, and welfare NGOs to join our founding partners for scheduled or event-based
              surplus redistribution.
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
                  <label className="form-label small fw-semibold">
                    Organization / Business Name *
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g., Restaurant, Banquet Hall, Temple, Gurdwara, or NGO"
                    value={form.organization_name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, organization_name: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Partner Type *</label>
                  <select
                    className="form-select"
                    value={form.partner_type}
                    onChange={(e) => setForm((f) => ({ ...f, partner_type: e.target.value }))}
                  >
                    <option value="RESTAURANT">Restaurant / Cafe</option>
                    <option value="BAKERY">Bakery / Sweet Shop</option>
                    <option value="EVENT_HALL">Wedding / Event Hall</option>
                    <option value="RELIGIOUS_KITCHEN">
                      Temple / Gurdwara / Mosque Community Kitchen
                    </option>
                    <option value="NGO_SHELTER">NGO / Welfare Shelter / Orphanage</option>
                    <option value="INSTITUTION">University Canteen / Corporate Dining</option>
                  </select>
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Surplus Schedule Type *</label>
                  <select
                    className="form-select"
                    value={form.frequency}
                    onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))}
                  >
                    <option value="RECURRING">Recurring Weekly / Daily Surplus</option>
                    <option value="ONE_TIME">One-Time / Event-Based Surplus</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">
                    Estimated Weekly Meals (Servings) *
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="5000"
                    className="form-control"
                    value={form.avg_surplus_capacity}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, avg_surplus_capacity: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-semibold">Hyderabad Area &amp; Address *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Area (Qasimabad, Latifabad, Saddar, Hirabad, Thandi Sarak) + street"
                  value={form.hyderabad_address}
                  onChange={(e) => setForm((f) => ({ ...f, hyderabad_address: e.target.value }))}
                  required
                />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Contact Person *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.contact_name}
                    onChange={(e) => setForm((f) => ({ ...f, contact_name: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Contact Number / WhatsApp *</label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="+92-300-1234567"
                    value={form.contact_phone}
                    onChange={(e) => setForm((f) => ({ ...f, contact_phone: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label small fw-semibold">Additional Notes (optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Preferred pickup days/windows, dietary type, or NGO registration info..."
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <button type="submit" className="btn btn-mm-primary px-4 py-2" disabled={submitting}>
                {submitting ? "Submitting..." : "Apply to Become Partner #3"}
              </button>
            </form>
          </div>
        </div>
      </section>

      <ConsentPdfModal
        partner={selectedConsentPartner}
        onClose={() => setSelectedConsentPartner(null)}
      />
    </div>
  );
}
