import { useState } from "react";

const MILESTONES = [
  {
    date: "September 2026",
    title: "FYP Proposal & Hyderabad Needs Assessment",
    desc: "Defined the Hyderabad surplus food redistribution architecture at SZABIST Hyderabad Campus with Supervisor Ma'am Saima Jatoi.",
  },
  {
    date: "November 2026",
    title: "SRS v1.0 & 3NF Transactional Schema",
    desc: "Formalized 8 core functional modules, ACID row-locking claim specifications, NGO verification workflows, and transparent impact rules.",
  },
  {
    date: "Pilot Launch",
    title: "Live Hyderabad Map & Multi-Role Portal",
    desc: "Launched free OpenStreetMap + Nominatim proximity discovery across Latifabad, Qasimabad, Saddar, Thandi Sarak, and Hirabad.",
  },
  {
    date: "Founding Partnerships",
    title: "2 Official Hyderabad Founding Partners",
    desc: "Onboarded Radha Krishna ISKCON Center Hyderabad and Sri Guru Nanak Dev Ji Trust Darbar Sahib for recurring Satvik prasad and Langar surplus rescues.",
  },
];

const GALLERY = [
  {
    id: 1,
    category: "Volunteer Teams",
    img: "/images/hero-rescue.jpg",
    title: "Community Volunteer Packing Drive",
    caption: "Hyderabad volunteers preparing sealed surplus boxes with Dual-OTP tracking.",
  },
  {
    id: 2,
    category: "Community Kitchens",
    img: "/images/food-daal-chawal.jpg",
    title: "Darbar Sahib — Fresh Langar Daal & Rice",
    caption: "Scheduled Langar surplus from Sri Guru Nanak Dev Ji Trust Darbar Sahib ready for shelters.",
  },
  {
    id: 3,
    category: "Community Kitchens",
    img: "/images/food-catering.jpg",
    title: "ISKCON Center — Satvik Prasad Surplus",
    caption: "100% pure vegetarian khichdi and puri-sabzi boxes shared by Radha Krishna ISKCON Center Hyderabad.",
  },
  {
    id: 4,
    category: "Food Drives",
    img: "/images/food-biryani.jpg",
    title: "Festive Satvik Pulao & Dal Packs",
    caption: "Individually packed surplus portions matched within minutes via Haversine proximity.",
  },
  {
    id: 5,
    category: "Food Drives",
    img: "/images/food-bakery.jpg",
    title: "Evening Langar Roti & Halwa Packs",
    caption: "Freshly wrapped evening family packs shared across neighboring Hyderabad communities.",
  },
  {
    id: 6,
    category: "Volunteer Teams",
    img: "/images/community-handoff.jpg",
    title: "Dignified Dual-OTP Shelter Handoff",
    caption: "Verified Pickup & Delivery OTP handoff between a local volunteer and a shelter coordinator.",
  },
];

const TESTIMONIALS = [
  {
    name: "Kitchen Seva Coordinator",
    role: "Radha Krishna ISKCON Center Hyderabad (Founding Partner)",
    quote:
      "Scheduling our Friday Satvik prasad and festive surplus on MealMitar takes less than a minute. Knowing every box reaches deserving Hyderabad families with OTP confirmation gives our kitchen complete peace of mind.",
  },
  {
    name: "Langar Seva Volunteer",
    role: "Sri Guru Nanak Dev Ji Trust Darbar Sahib (Founding Partner)",
    quote:
      "Sharing daily and weekly Langar surplus through MealMitar ensures zero food is ever wasted. Local volunteers verify the Pickup OTP at our courtyard and deliver directly to shelters.",
  },
];

export default function AchievementsPage() {
  const [galleryFilter, setGalleryFilter] = useState("All");

  const filteredGallery =
    galleryFilter === "All"
      ? GALLERY
      : GALLERY.filter((g) => g.category === galleryFilter);

  return (
    <div className="container py-4 py-lg-5">
      <div className="text-center mb-5">
        <span className="badge mm-badge-saffron rounded-pill px-3 py-1 mb-2">
          Milestones &amp; Community Impact
        </span>
        <h1 className="display-6 fw-bold mb-2">MealMitar Achievements</h1>
        <p className="text-muted small mx-auto mb-0" style={{ maxWidth: 620 }}>
          Tracking our engineering milestones, Hyderabad pilot food rescues, and the community
          voices powering zero-waste hospitality.
        </p>
      </div>

      {/* 1. Milestone Timeline */}
      <section className="mb-5">
        <h3 className="fw-bold mb-3">Project &amp; Pilot Timeline</h3>
        <div className="row g-3">
          {MILESTONES.map((m) => (
            <div className="col-md-6 col-lg-3" key={m.title}>
              <div className="mm-card p-4 h-100">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <span className="mm-timeline-dot" />
                  <span className="small fw-bold text-success">{m.date}</span>
                </div>
                <h6 className="fw-bold mb-2">{m.title}</h6>
                <p className="small text-muted mb-0">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Moments of Impact (Filterable Photo Gallery) */}
      <section className="mb-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h3 className="fw-bold mb-0">Moments of Impact</h3>
            <p className="text-muted small mb-0">
              Visual highlights from Hyderabad kitchens, rescues, and volunteer handoffs.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {["All", "Food Drives", "Community Kitchens", "Volunteer Teams"].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${
                  galleryFilter === cat ? "btn-mm-primary" : "btn-outline-secondary"
                }`}
                onClick={() => setGalleryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="row g-4">
          {filteredGallery.map((item) => (
            <div className="col-md-6 col-lg-4" key={item.id}>
              <div className="mm-card mm-card-hover overflow-hidden h-100">
                <div className="mm-photo-frame mm-ratio-4x3">
                  <img src={item.img} alt={item.title} />
                  <span className="badge bg-dark bg-opacity-75 position-absolute top-0 end-0 m-2">
                    {item.category}
                  </span>
                </div>
                <div className="p-3">
                  <h6 className="fw-bold mb-1">{item.title}</h6>
                  <p className="small text-muted mb-0">{item.caption}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Community Voices (Testimonials) */}
      <section className="mm-warm-band p-4 p-lg-5">
        <div className="text-center mb-4">
          <h3 className="fw-bold mb-1">Community Voices</h3>
          <p className="text-muted small mb-0">
            Perspectives from Hyderabad donors, verified NGOs, and volunteer riders.
          </p>
        </div>

        <div className="row g-4">
          {TESTIMONIALS.map((t) => (
            <div className="col-md-6" key={t.name}>
              <div className="mm-card p-4 h-100 d-flex flex-column">
                <i className="bi bi-quote fs-2 text-warning mb-2" />
                <p className="small text-muted flex-grow-1 mb-3">&ldquo;{t.quote}&rdquo;</p>
                <div className="pt-2 border-top">
                  <div className="fw-bold small">{t.name}</div>
                  <div className="text-success" style={{ fontSize: "0.78rem" }}>
                    {t.role}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
