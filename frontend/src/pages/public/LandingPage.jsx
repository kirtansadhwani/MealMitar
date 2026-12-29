import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { HYDERABAD_CENTER } from "../../services/geocoding";
import DiscoveryMap from "../../components/map/DiscoveryMap";
import ListingCard from "../../components/listings/ListingCard";
import ClaimConfirmModal from "../../components/listings/ClaimConfirmModal";

export default function LandingPage({ onOpenDonateModal }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState([]);
  const [scheduleFilter, setScheduleFilter] = useState("");
  const [dietaryFilter, setDietaryFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedListing, setSelectedListing] = useState(null);
  const [claimingListing, setClaimingListing] = useState(null);

  useEffect(() => {
    api.get("/impact/summary").then((res) => setSummary(res.data)).catch(() => {});
    api.get("/categories").then((res) => setCategories(res.data.categories || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const params = { lat: HYDERABAD_CENTER.lat, lng: HYDERABAD_CENTER.lng };
    if (scheduleFilter) params.schedule_type = scheduleFilter;
    if (dietaryFilter) params.dietary_type = dietaryFilter;
    if (categoryFilter) params.category_id = categoryFilter;

    api
      .get("/listings/public", { params })
      .then((res) => setListings(res.data.listings || []))
      .catch(() => {});
  }, [scheduleFilter, dietaryFilter, categoryFilter]);

  const claimTarget =
    user?.role === "RECIPIENT" || user?.role === "NGO"
      ? "/discover"
      : user?.role === "VOLUNTEER"
        ? "/volunteer/dashboard"
        : "/register?role=NGO";

  const handleAcceptRescue = (item) => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (user.role === "RECIPIENT" || user.role === "NGO") {
      setClaimingListing(item);
      return;
    }
    if (user.role === "VOLUNTEER") {
      navigate("/volunteer/dashboard");
      return;
    }
    navigate("/discover");
  };

  return (
    <div className="container py-4 py-lg-5">
      {/* 1. Full-Width Split Dual-Intent Hero Section */}
      <section className="mm-hero p-4 p-lg-5 mb-4 shadow-sm">
        <div className="row align-items-center g-4">
          <div className="col-lg-6">
            <span className="badge bg-white bg-opacity-20 text-success rounded-pill px-3 py-2 mb-3">
              <i className="bi bi-geo-alt-fill text-warning me-1" />
              Hyderabad, Sindh &bull; Surplus Food Redistribution
            </span>
            <h1 className="display-5 fw-bold mb-3">
              Turning Surplus Meals into Hope Across Hyderabad
            </h1>
            <p className="lead text-white text-opacity-90 mb-4">
              MealMitar connects restaurants, weddings, temples, gurdwaras, mosques, and households
              with verified NGOs, shelters, families, and community volunteers before edible food
              goes to waste.
            </p>
            <div className="d-flex flex-wrap gap-3">
              <button
                type="button"
                className="btn btn-mm-saffron btn-lg px-4 py-3 shadow-sm d-inline-flex align-items-center gap-2"
                onClick={onOpenDonateModal}
              >
                <i className="bi bi-box2-heart-fill" />
                Donate Surplus Food
              </button>
              <Link
                to={claimTarget}
                className="btn btn-light btn-lg fw-bold px-4 py-3 text-success shadow-sm d-inline-flex align-items-center gap-2"
              >
                <i className="bi bi-geo-alt-fill" />
                Claim / Rescue Meals
              </Link>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="position-relative">
              <div className="mm-photo-frame mm-ratio-16x10 rounded-4 shadow-lg border border-white border-opacity-25">
                <img
                  src="/images/hero-rescue.jpg"
                  alt="MealMitar volunteers in Hyderabad packing fresh surplus meal boxes"
                />
              </div>
              <div
                className="position-absolute bottom-0 start-0 m-3 px-3 py-2 rounded-3 shadow"
                style={{ backgroundColor: "rgba(255,255,255,0.95)", color: "var(--mm-ink)" }}
              >
                <div className="d-flex align-items-center gap-2">
                  <span className="badge bg-success rounded-pill">LIVE</span>
                  <span className="fw-bold small mm-tabular">
                    {summary?.active_listings ?? listings.length} Active Surplus Windows in
                    Hyderabad
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Founding Partner Trust Strip */}
      <section className="mm-card px-4 py-3 mb-4 border-success border-opacity-25">
        <div className="d-flex flex-column flex-md-row align-items-center justify-content-between gap-2 text-center text-md-start">
          <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-md-start gap-2 small">
            <span className="badge mm-badge-saffron rounded-pill px-3 py-1">
              <i className="bi bi-award-fill me-1" />
              Founding Partners
            </span>
            <span className="text-muted">
              Officially Partnered in Hyderabad with{" "}
              <strong className="text-dark">Radha Krishna ISKCON Center Hyderabad</strong> &amp;{" "}
              <strong className="text-dark">Sri Guru Nanak Dev Ji Trust Darbar Sahib</strong>
            </span>
          </div>
          <Link
            to="/partners"
            className="small fw-bold text-success text-decoration-none text-nowrap"
          >
            Meet Our Partners &rarr;
          </Link>
        </div>
      </section>

      {/* 2. Authentic Live Impact Counter Strip */}
      <section className="row g-3 mb-5">
        {[
          {
            icon: "bi-heart-fill",
            label: "Meals Rescued",
            value: summary?.total_meals_rescued ?? 0,
            color: "var(--mm-primary)",
          },
          {
            icon: "bi-recycle",
            label: "Kg Food Saved",
            value: `${summary?.total_waste_diverted_kg ?? 0} kg`,
            color: "var(--mm-saffron-hover)",
          },
          {
            icon: "bi-patch-check-fill",
            label: "Verified Partners",
            value: summary?.verified_partners ?? 2,
            color: "var(--mm-primary)",
          },
          {
            icon: "bi-bicycle",
            label: "Active Volunteers",
            value: summary?.active_volunteers ?? 0,
            color: "var(--mm-info)",
          },
        ].map((stat) => (
          <div className="col-6 col-lg-3" key={stat.label}>
            <div className="mm-card p-3 p-md-4 h-100 d-flex align-items-center gap-3">
              <div
                className="rounded-3 d-inline-flex align-items-center justify-content-center flex-shrink-0"
                style={{
                  width: 48,
                  height: 48,
                  backgroundColor: "var(--mm-primary-soft)",
                  color: stat.color,
                }}
              >
                <i className={`bi ${stat.icon} fs-4`} />
              </div>
              <div>
                <div className="mm-kpi-value fs-3 mm-tabular">{stat.value}</div>
                <div className="small text-muted">{stat.label}</div>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* 3. Live Surplus Food Feed & Interactive Map Split View */}
      <section className="mb-5">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
          <div>
            <span className="badge mm-badge-saffron rounded-pill px-3 py-1 mb-2">
              <i className="bi bi-broadcast me-1" />
              Live Hyderabad Surplus Feed
            </span>
            <h2 className="fw-bold mb-1">Available Food Rescues Right Now</h2>
            <p className="text-muted small mb-0">
              Filter by schedule, dietary tag, or category—or click any map pin to inspect proximity
              and collection countdowns.
            </p>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="btn-group btn-group-sm">
              {[
                { value: "", label: "All" },
                { value: "VEG", label: "Veg" },
                { value: "NON_VEG", label: "Non-Veg" },
              ].map((d) => (
                <button
                  key={d.label}
                  type="button"
                  className={`btn ${
                    dietaryFilter === d.value ? "btn-mm-primary" : "btn-outline-secondary"
                  }`}
                  onClick={() => setDietaryFilter(d.value)}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <select
              className="form-select form-select-sm"
              style={{ width: "auto" }}
              value={scheduleFilter}
              onChange={(e) => setScheduleFilter(e.target.value)}
            >
              <option value="">All Schedules</option>
              <option value="INSTANT">Instant Surplus</option>
              <option value="RECURRING">Scheduled Recurring</option>
            </select>

            <select
              className="form-select form-select-sm"
              style={{ width: "auto" }}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row g-3">
          <div className="col-lg-5">
            <div className="mm-card p-3 h-100">
              <DiscoveryMap
                center={HYDERABAD_CENTER}
                radiusKm={10}
                listings={listings}
                selectedListingId={selectedListing?.listing_id}
                onSelectListing={setSelectedListing}
                height={470}
              />
            </div>
          </div>

          <div className="col-lg-7">
            {listings.length === 0 ? (
              <div className="mm-card p-5 text-center h-100 d-flex flex-column justify-content-center">
                <i className="bi bi-basket2 fs-1 text-muted d-block mb-2" />
                <h5 className="fw-bold">No listings match these filters</h5>
                <p className="text-muted small mb-3">
                  Reset filters or share fresh surplus from your kitchen or venue.
                </p>
                <div>
                  <button
                    type="button"
                    className="btn btn-mm-saffron btn-sm px-3"
                    onClick={onOpenDonateModal}
                  >
                    Donate Surplus Food
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="d-flex flex-column gap-3 pe-1"
                style={{ maxHeight: 525, overflowY: "auto" }}
              >
                {listings.map((item) => (
                  <ListingCard
                    key={item.listing_id}
                    listing={item}
                    selected={selectedListing?.listing_id === item.listing_id}
                    onSelect={setSelectedListing}
                    onClaimClick={handleAcceptRescue}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. How MealMitar Works (3-Step Visual Workflow with Photography) */}
      <section className="mm-warm-band p-4 p-lg-5">
        <div className="text-center mb-4">
          <span className="badge mm-badge-normal rounded-pill px-3 py-1 mb-2">
            Transparent 3-Step Workflow
          </span>
          <h2 className="fw-bold mb-1">How MealMitar Rescues Food With Dignity</h2>
          <p className="text-muted small mb-0">
            Fast donor listing, transparent freshness disclosure, and atomic claim-locked handoffs.
          </p>
        </div>

        <div className="row g-4">
          {[
            {
              step: "1",
              img: "/images/food-catering.jpg",
              title: "List Surplus in Under 2 Minutes",
              body: "Restaurants, wedding halls, temples, and households post instant surplus or weekly recurring langar/prasad windows with quantity, dietary tag, and Hyderabad pickup pin.",
            },
            {
              step: "2",
              img: "/images/food-daal-chawal.jpg",
              title: "Freshness & Condition Disclosure",
              body: "Donors declare preparation timing, storage condition, and strict TTL collection deadlines. Expired listings lock automatically so claims stay timely and informed.",
            },
            {
              step: "3",
              img: "/images/community-handoff.jpg",
              title: "GPS Pickup & Dignified Handoff",
              body: "Verified NGOs, families, and local volunteers accept rescues with database row-locking (no double-claims) and confirm handoff using a 6-character pickup code.",
            },
          ].map((card) => (
            <div className="col-md-4" key={card.step}>
              <div className="mm-card mm-card-hover overflow-hidden h-100 d-flex flex-column">
                <div className="mm-photo-frame mm-ratio-4x3">
                  <img src={card.img} alt={card.title} />
                  <span className="mm-step-number position-absolute top-0 start-0 m-3 shadow-sm">
                    {card.step}
                  </span>
                </div>
                <div className="p-4 flex-grow-1">
                  <h5 className="fw-bold mb-2">{card.title}</h5>
                  <p className="text-muted small mb-0">{card.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {claimingListing && (
        <ClaimConfirmModal
          listing={claimingListing}
          user={user}
          onClose={() => setClaimingListing(null)}
          onSuccess={() => {
            setClaimingListing(null);
            navigate("/claims");
          }}
        />
      )}
    </div>
  );
}
