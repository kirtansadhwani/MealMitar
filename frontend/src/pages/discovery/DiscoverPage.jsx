import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api, { extractErrorMessage } from "../../services/api";
import {
  HYDERABAD_AREAS,
  HYDERABAD_CENTER,
  getBrowserLocation,
} from "../../services/geocoding";
import DiscoveryMap from "../../components/map/DiscoveryMap";
import ListingCard from "../../components/listings/ListingCard";
import ClaimConfirmModal from "../../components/listings/ClaimConfirmModal";

export default function DiscoverPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [center, setCenter] = useState({
    lat: user?.default_lat || HYDERABAD_CENTER.lat,
    lng: user?.default_lng || HYDERABAD_CENTER.lng,
  });
  const [radiusKm, setRadiusKm] = useState(5);
  const [categoryId, setCategoryId] = useState("");
  const [sortBy, setSortBy] = useState("priority");
  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState([]);
  const [selected, setSelected] = useState(null);
  const [claimingListing, setClaimingListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [geoWarning, setGeoWarning] = useState("");
  const [mobileView, setMobileView] = useState("list");

  useEffect(() => {
    api
      .get("/categories")
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => {});
  }, []);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        lat: center.lat,
        lng: center.lng,
        radius_km: radiusKm,
        sort: sortBy,
      };
      if (categoryId) params.category_id = categoryId;
      const res = await api.get("/listings/discover", { params });
      setListings(res.data.listings || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [center.lat, center.lng, radiusKm, categoryId, sortBy]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const handleUseGps = async () => {
    setGeoWarning("");
    try {
      const pos = await getBrowserLocation();
      setCenter(pos);
    } catch (err) {
      setGeoWarning(err.message);
    }
  };

  const isUnverifiedNgo =
    user?.role === "NGO" && user?.ngo_organization?.verification_status !== "APPROVED";

  return (
    <div className="container-fluid px-3 px-lg-4 py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="fw-bold mb-0">Discover Nearby Surplus Food</h2>
          <p className="text-muted small mb-0">
            Ranked by proximity (45%), perishability urgency (35%), and intake capacity fit (20%).
          </p>
        </div>

        <div className="d-flex d-lg-none btn-group btn-group-sm">
          <button
            type="button"
            className={`btn ${mobileView === "list" ? "btn-mm-primary" : "btn-outline-secondary"}`}
            onClick={() => setMobileView("list")}
          >
            List ({listings.length})
          </button>
          <button
            type="button"
            className={`btn ${mobileView === "map" ? "btn-mm-primary" : "btn-outline-secondary"}`}
            onClick={() => setMobileView("map")}
          >
            Map
          </button>
        </div>
      </div>

      {isUnverifiedNgo && (
        <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 small">
          <span>
            <i className="bi bi-exclamation-triangle me-1" />
            <strong>NGO Verification Status: {user.ngo_organization?.verification_status}.</strong>{" "}
            Bulk listings (20+ servings) unlock once an administrator approves your credentials.
          </span>
          <Link to="/ngo/verification" className="btn btn-sm btn-warning fw-semibold">
            Upload Credentials
          </Link>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mm-card p-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <label className="form-label small fw-semibold mb-1">Hyderabad Area / GPS</label>
            <div className="input-group input-group-sm">
              <select
                className="form-select"
                onChange={(e) => {
                  const area = HYDERABAD_AREAS[Number(e.target.value)];
                  if (area) setCenter({ lat: area.lat, lng: area.lng });
                }}
                defaultValue=""
              >
                <option value="" disabled>
                  Jump to Hyderabad area...
                </option>
                {HYDERABAD_AREAS.map((a, idx) => (
                  <option value={idx} key={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-mm-outline"
                onClick={handleUseGps}
                title="Use device location"
              >
                <i className="bi bi-crosshair" />
              </button>
            </div>
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-semibold mb-1">
              Search Radius: <span className="text-success mm-tabular">{radiusKm} km</span>
            </label>
            <input
              type="range"
              className="form-range"
              min="1"
              max="25"
              step="1"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
            />
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-semibold mb-1">Food Category</label>
            <select
              className="form-select form-select-sm"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option value={c.category_id} key={c.category_id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-semibold mb-1">Sort Results By</label>
            <div className="d-flex gap-2">
              <select
                className="form-select form-select-sm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="priority">Priority Match Score</option>
                <option value="distance">Nearest Distance</option>
                <option value="deadline">Expiring Soonest</option>
              </select>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={fetchListings}
                title="Refresh"
              >
                <i className="bi bi-arrow-clockwise" />
              </button>
            </div>
          </div>
        </div>
        {geoWarning && (
          <div className="small text-warning mt-2">
            <i className="bi bi-info-circle me-1" />
            {geoWarning}
          </div>
        )}
      </div>

      {error && <div className="alert alert-danger small py-2">{error}</div>}

      <div className="row g-3">
        {/* Interactive Map Column */}
        <div
          className={`col-lg-6 ${
            mobileView === "map" ? "d-block" : "d-none d-lg-block"
          }`}
        >
          <div className="mm-card p-3">
            <DiscoveryMap
              center={center}
              radiusKm={radiusKm}
              listings={listings}
              selectedListingId={selected?.listing_id}
              onSelectListing={(item) => setSelected(item)}
              onCenterPick={(coords) => setCenter(coords)}
              height={540}
            />
          </div>
        </div>

        {/* Priority Listings Column */}
        <div
          className={`col-lg-6 ${
            mobileView === "list" ? "d-block" : "d-none d-lg-block"
          }`}
        >
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-success" />
            </div>
          ) : listings.length === 0 ? (
            <div className="mm-card p-5 text-center">
              <i className="bi bi-geo-alt fs-1 text-muted d-block mb-2" />
              <h5 className="fw-bold">No active listings within {radiusKm} km</h5>
              <p className="text-muted small mb-3">
                Try expanding your search radius or clicking a different area of Hyderabad on the
                map.
              </p>
              <button
                type="button"
                className="btn btn-sm btn-mm-outline"
                onClick={() => setRadiusKm(25)}
              >
                Expand to 25 km
              </button>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3" style={{ maxHeight: 590, overflowY: "auto" }}>
              {listings.map((item) => (
                <ListingCard
                  key={item.listing_id}
                  listing={item}
                  selected={selected?.listing_id === item.listing_id}
                  onSelect={setSelected}
                  onClaimClick={
                    user?.role === "RECIPIENT" || user?.role === "NGO"
                      ? (l) => setClaimingListing(l)
                      : null
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>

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
