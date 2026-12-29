import { useState } from "react";
import { Link } from "react-router-dom";
import api, { extractErrorMessage } from "../../services/api";

export default function SafetyDisclaimerBanner() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setStatus({ type: "", text: "" });
    setSubmitting(true);
    try {
      const res = await api.post("/community/newsletter", { email });
      setStatus({ type: "success", text: res.data.message });
      setEmail("");
    } catch (err) {
      setStatus({ type: "error", text: extractErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="mm-footer pt-5 pb-4 mt-auto">
      <div className="container">
        <div className="row g-4 pb-4 border-bottom border-secondary border-opacity-25">
          {/* Column 1: Mission & UN SDG Alignment */}
          <div className="col-lg-4">
            <div className="d-flex align-items-center gap-2 mb-2">
              <span
                className="d-inline-flex align-items-center justify-content-center rounded-3 text-white"
                style={{ width: 34, height: 34, backgroundColor: "var(--mm-primary)" }}
              >
                <i className="bi bi-heart-fill text-warning" />
              </span>
              <h5 className="fw-bold mb-0">MealMitar</h5>
            </div>
            <p className="small text-white-50 mb-3">
              Rescuing Food, Restoring Dignity. A location-aware surplus food redistribution
              platform uniting Hyderabad&apos;s donors, religious kitchens, verified NGOs, and
              community volunteers.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <span className="mm-sdg-badge mm-sdg-1">SDG 1</span>
              <span className="mm-sdg-badge mm-sdg-2">SDG 2: Zero Hunger</span>
              <span className="mm-sdg-badge mm-sdg-12">SDG 12: Responsible Consumption</span>
            </div>
          </div>

          {/* Column 2: Quick Navigation */}
          <div className="col-6 col-lg-2">
            <h6 className="fw-bold mb-3">Quick Links</h6>
            <ul className="list-unstyled small d-flex flex-column gap-2 mb-0">
              <li><Link to="/">Home</Link></li>
              <li><Link to="/about">About MealMitar</Link></li>
              <li><Link to="/achievements">Achievements</Link></li>
              <li><Link to="/partners">Partners &amp; NGOs</Link></li>
              <li><Link to="/volunteer">Volunteer Network</Link></li>
              <li><Link to="/team">Our Team</Link></li>
              <li><Link to="/discover">Live Rescue Map</Link></li>
            </ul>
          </div>

          {/* Column 3: Hyderabad Contact Info & Socials */}
          <div className="col-6 col-lg-3">
            <h6 className="fw-bold mb-3">Hyderabad Contact</h6>
            <ul className="list-unstyled small d-flex flex-column gap-2 mb-3">
              <li>
                <i className="bi bi-geo-alt-fill text-warning me-2" />
                SZABIST Hyderabad Campus, Thandi Sarak, Sindh, Pakistan
              </li>
              <li>
                <i className="bi bi-telephone-fill text-warning me-2" />
                24/7 Coordination Helpline: +92-300-MEAL-HYD
              </li>
              <li>
                <i className="bi bi-envelope-fill text-warning me-2" />
                hello@mealmitar.org
              </li>
            </ul>
            <div className="d-flex gap-2">
              {[
                { icon: "bi-facebook", label: "Facebook" },
                { icon: "bi-instagram", label: "Instagram" },
                { icon: "bi-linkedin", label: "LinkedIn" },
                { icon: "bi-whatsapp", label: "WhatsApp" },
              ].map((s) => (
                <a
                  key={s.label}
                  href="#newsletter"
                  aria-label={s.label}
                  className="d-inline-flex align-items-center justify-content-center rounded-circle bg-white bg-opacity-10 text-white"
                  style={{ width: 34, height: 34 }}
                >
                  <i className={`bi ${s.icon}`} />
                </a>
              ))}
            </div>
          </div>

          {/* Column 4: Working Newsletter Signup */}
          <div className="col-lg-3" id="newsletter">
            <h6 className="fw-bold mb-3">Community Updates</h6>
            <p className="small text-white-50 mb-2">
              Get monthly Hyderabad food rescue highlights and community drive announcements.
            </p>
            <form onSubmit={handleSubscribe} className="d-flex gap-2">
              <input
                type="email"
                className="form-control form-control-sm"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <button
                type="submit"
                className="btn btn-mm-saffron btn-sm px-3 flex-shrink-0"
                disabled={submitting}
              >
                {submitting ? "..." : "Join"}
              </button>
            </form>
            {status.text && (
              <div
                className={`small mt-2 ${
                  status.type === "success" ? "text-warning" : "text-danger"
                }`}
              >
                {status.text}
              </div>
            )}
          </div>
        </div>

        {/* SRS Section 5.2 Intermediary & Food Handling Notice */}
        <div className="pt-3 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2 small text-white-50">
          <div>
            <strong className="text-white">Intermediary &amp; Food Handling Notice:</strong>{" "}
            MealMitar coordinates surplus food information and local handoffs only. It does not
            prepare, store, physically inspect, test, certify, or transport food, and processes
            zero monetary transactions. Handling and consumption decisions remain the responsibility
            of donors and recipients.
          </div>
          <div className="text-nowrap">&copy; {new Date().getFullYear()} MealMitar &bull; Hyderabad</div>
        </div>
      </div>
    </footer>
  );
}
