import UrgencyBadge from "../common/UrgencyBadge";
import { CONDITION_LABELS, getUrgencyLevel } from "../../utils/formatters";

function getFallbackFoodPhoto(listing) {
  const cat = (listing.category_name || "").toLowerCase();
  const title = (listing.title || "").toLowerCase();
  if (cat.includes("bakery") || title.includes("naan") || title.includes("bread")) {
    return "/images/food-bakery.jpg";
  }
  if (cat.includes("catering") || title.includes("tray") || title.includes("wedding")) {
    return "/images/food-catering.jpg";
  }
  if (title.includes("daal") || title.includes("langar") || listing.dietary_type === "VEG") {
    return "/images/food-daal-chawal.jpg";
  }
  return "/images/food-biryani.jpg";
}

const DIETARY_META = {
  VEG: { label: "Veg", cls: "mm-badge-veg", icon: "bi-circle-fill" },
  NON_VEG: { label: "Non-Veg", cls: "mm-badge-nonveg", icon: "bi-caret-up-fill" },
  MIXED: { label: "Mixed", cls: "mm-badge-saffron", icon: "bi-stars" },
};

export default function ListingCard({ listing, selected, onSelect, onClaimClick }) {
  const urgency = getUrgencyLevel(listing.remaining_seconds);
  const stripClass = `mm-urgency-strip-${urgency}`;
  const isRecurring = listing.schedule_type === "RECURRING";
  const dietary = DIETARY_META[listing.dietary_type] || DIETARY_META.MIXED;
  const fallbackImg = getFallbackFoodPhoto(listing);
  const photoSrc = listing.image_url || fallbackImg;

  return (
    <div
      className={`mm-card mm-card-hover overflow-hidden ${stripClass} ${
        selected ? "border-success border-2" : ""
      }`}
      onClick={() => onSelect && onSelect(listing)}
      style={{ cursor: onSelect ? "pointer" : "default" }}
    >
      <div className="row g-0">
        {/* Aspect-Ratio-Locked Food Photo */}
        <div className="col-sm-4">
          <div className="mm-photo-frame h-100" style={{ minHeight: 165 }}>
            <img
              src={photoSrc}
              alt={listing.title}
              onError={(e) => {
                if (e.currentTarget.src !== window.location.origin + fallbackImg) {
                  e.currentTarget.src = fallbackImg;
                }
              }}
            />
            <span
              className={`badge rounded-pill position-absolute top-0 start-0 m-2 ${dietary.cls}`}
              style={{ fontSize: "0.7rem" }}
            >
              <i className={`bi ${dietary.icon} me-1`} style={{ fontSize: "0.55rem" }} />
              {dietary.label}
            </span>
          </div>
        </div>

        {/* Details Column */}
        <div className="col-sm-8 p-3 d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
            <div className="d-flex flex-wrap align-items-center gap-1">
              <span className="badge text-bg-light border small fw-normal">
                {listing.category_name}
              </span>
              {isRecurring ? (
                <span className="badge mm-badge-saffron small">
                  <i className="bi bi-arrow-repeat me-1" />
                  Recurring
                </span>
              ) : (
                <span className="badge mm-badge-normal small">
                  <i className="bi bi-lightning-charge-fill me-1" />
                  Instant
                </span>
              )}
              {listing.is_bulk && (
                <span className="badge mm-badge-info small">Bulk NGO</span>
              )}
            </div>
            <UrgencyBadge deadlineIso={listing.collection_deadline} />
          </div>

          <h6 className="fw-bold mb-1 mt-1">{listing.title}</h6>

          {isRecurring && listing.recurrence_pattern && (
            <div className="small fw-semibold mb-1" style={{ color: "var(--mm-saffron-hover)" }}>
              <i className="bi bi-calendar-week me-1" />
              {listing.recurrence_pattern}
            </div>
          )}

          <div className="d-flex flex-wrap gap-3 small text-muted mb-1">
            <span>
              <i className="bi bi-basket2 me-1 text-success" />
              <strong className="text-dark">
                {listing.quantity_value} {listing.quantity_unit.toLowerCase()}
              </strong>{" "}
              (~{listing.estimated_servings} servings)
            </span>
            <span>
              <i className="bi bi-thermometer-half me-1" />
              {CONDITION_LABELS[listing.food_condition] || listing.food_condition}
            </span>
          </div>

          <div className="small text-muted mb-2">
            <i className="bi bi-geo-alt-fill me-1 text-danger" />
            {listing.pickup_address}
            {listing.distance_km !== undefined && (
              <span className="ms-2 fw-semibold text-success mm-tabular">
                &bull; {listing.distance_km} km away
              </span>
            )}
          </div>

          <div className="mt-auto d-flex justify-content-between align-items-center pt-2 border-top">
            <div className="small text-muted text-truncate me-2">
              <strong className="text-dark">{listing.donor_name}</strong>
              {listing.priority_score !== undefined && (
                <span className="ms-2 badge rounded-pill text-bg-light border mm-tabular">
                  Match {listing.priority_score}
                </span>
              )}
            </div>

            {onClaimClick && (
              <button
                type="button"
                className="btn btn-sm btn-mm-primary px-3 flex-shrink-0"
                disabled={listing.can_claim === false}
                title={listing.eligibility_reason || "Accept this surplus rescue"}
                onClick={(e) => {
                  e.stopPropagation();
                  onClaimClick(listing);
                }}
              >
                {listing.can_claim === false ? "Verified NGO Only" : "Accept Rescue"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
