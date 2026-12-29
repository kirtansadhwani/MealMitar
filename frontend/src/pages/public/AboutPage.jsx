import { Link } from "react-router-dom";

export default function AboutPage() {
  return (
    <div className="container py-4 py-lg-5">
      {/* Mission & Local Story */}
      <section className="row align-items-center g-4 mb-5">
        <div className="col-lg-6">
          <span className="badge mm-badge-normal rounded-pill px-3 py-1 mb-2">
            About MealMitar &bull; Hyderabad, Sindh
          </span>
          <h1 className="display-6 fw-bold mb-3">
            Bridging Surplus Abundance and Community Need Across Hyderabad
          </h1>
          <p className="text-muted mb-3">
            Every evening across Hyderabad—from wedding halls on Thandi Sarak and busy eateries on
            Autobahn Road to bakeries, university canteens, temples, gurdwaras, mosques, and family
            kitchens—wholesome, edible surplus food goes uncollected because manual phone
            coordination is simply too slow for perishable meals.
          </p>
          <p className="text-muted mb-4">
            <strong>MealMitar</strong> (developed as a SZABIST Hyderabad Computer Science Final Year
            Project) solves this coordination gap through proximity-aware OpenStreetMap discovery,
            strict TTL expiration countdowns, administrator-verified NGO bulk access, and
            concurrency-safe claim locking—all at zero financial cost.
          </p>
          <div className="d-flex flex-wrap gap-2">
            <Link to="/partners" className="btn btn-mm-primary px-4">
              Join as a Partner
            </Link>
            <Link to="/volunteer" className="btn btn-mm-outline px-4">
              Volunteer With Us
            </Link>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="mm-photo-frame mm-ratio-16x10 rounded-4 shadow">
            <img
              src="/images/community-handoff.jpg"
              alt="MealMitar volunteer coordinating a dignified food handoff in Hyderabad"
            />
          </div>
        </div>
      </section>

      {/* The Problem & Solution Visual Stats */}
      <section className="mm-warm-band p-4 p-lg-5 mb-5">
        <div className="text-center mb-4">
          <h2 className="fw-bold mb-1">The Challenge vs. The MealMitar Approach</h2>
          <p className="text-muted small mb-0">
            Grounded in UNEP Food Waste Index 2024 &amp; FAO food-loss research cited in our SRS.
          </p>
        </div>

        <div className="row g-4">
          <div className="col-md-6">
            <div className="mm-card p-4 h-100 border-danger border-opacity-25">
              <span className="badge mm-badge-critical mb-2">The Problem</span>
              <h4 className="fw-bold mb-3">Fragmented Logistics &amp; Perishable Loss</h4>
              <ul className="list-unstyled d-flex flex-column gap-3 small text-muted mb-0">
                <li>
                  <i className="bi bi-x-circle-fill text-danger me-2" />
                  <strong>Narrow Safe Windows:</strong> Cooked food spoils within 2–4 hours when
                  donors rely on slow, manual phone calls.
                </li>
                <li>
                  <i className="bi bi-x-circle-fill text-danger me-2" />
                  <strong>Double-Booking &amp; No-Shows:</strong> Informal group chats cause
                  duplicate pickups, wasted travel, and uncollected meals.
                </li>
                <li>
                  <i className="bi bi-x-circle-fill text-danger me-2" />
                  <strong>Accountability Gaps:</strong> Without NGO verification, commercial donors
                  hesitate to share bulk trays due to resale concerns.
                </li>
              </ul>
            </div>
          </div>

          <div className="col-md-6">
            <div className="mm-card p-4 h-100 border-success border-opacity-25">
              <span className="badge mm-badge-normal mb-2">The MealMitar Solution</span>
              <h4 className="fw-bold mb-3">Location-Aware, Transactional Coordination</h4>
              <ul className="list-unstyled d-flex flex-column gap-3 small text-muted mb-0">
                <li>
                  <i className="bi bi-check-circle-fill text-success me-2" />
                  <strong>Haversine Priority Matching:</strong> Ranks nearby Hyderabad surplus by
                  distance (45%), perishability urgency (35%), and intake capacity (20%).
                </li>
                <li>
                  <i className="bi bi-check-circle-fill text-success me-2" />
                  <strong>ACID Row Locking:</strong> MySQL <code>SELECT ... FOR UPDATE</code>{" "}
                  guarantees one active reservation per listing with 30-minute hold timers.
                </li>
                <li>
                  <i className="bi bi-check-circle-fill text-success me-2" />
                  <strong>Verified NGO Bulk Gate:</strong> Admin credential review unlocks bulk
                  claims (20+ servings) for trusted charities and shelters.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* UN Sustainable Development Goals Alignment */}
      <section>
        <div className="text-center mb-4">
          <span className="badge mm-badge-saffron rounded-pill px-3 py-1 mb-2">
            Global Impact Framework
          </span>
          <h2 className="fw-bold mb-1">UN Sustainable Development Goals (SDG) Alignment</h2>
          <p className="text-muted small mb-0">
            Every rescued meal directly contributes to global poverty alleviation, hunger relief,
            and sustainable urban consumption.
          </p>
        </div>

        <div className="row g-4">
          {[
            {
              badge: "SDG 1",
              cls: "mm-sdg-1",
              title: "No Poverty",
              target: "Targets 1.2 & 1.4",
              desc: "Eliminates meal acquisition expenses for daily-wage households and students while lowering daily procurement costs for registered shelters and orphanages at zero platform cost.",
            },
            {
              badge: "SDG 2",
              cls: "mm-sdg-2",
              title: "Zero Hunger",
              target: "Target 2.1",
              desc: "Channels freshly prepared, nutritious surplus from local restaurants, events, and religious kitchens directly to food-insecure individuals and welfare shelters before spoilage.",
            },
            {
              badge: "SDG 12",
              cls: "mm-sdg-12",
              title: "Responsible Consumption & Production",
              target: "Target 12.3",
              desc: "Halves avoidable retail and food-service waste through rapid neighborhood matching, transparent 0.4 kg/serving waste-diversion tracking, and recurring surplus schedules.",
            },
          ].map((sdg) => (
            <div className="col-md-4" key={sdg.badge}>
              <div className="mm-card mm-card-hover p-4 h-100">
                <span className={`mm-sdg-badge ${sdg.cls} mb-3`}>
                  {sdg.badge}: {sdg.title}
                </span>
                <div className="small fw-semibold text-muted mb-2">{sdg.target}</div>
                <p className="small text-muted mb-0">{sdg.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
