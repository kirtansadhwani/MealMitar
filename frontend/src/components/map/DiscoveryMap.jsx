import { useEffect, useRef } from "react";
import L from "leaflet";
import { HYDERABAD_CENTER } from "../../services/geocoding";
import { formatCountdown, getUrgencyLevel } from "../../utils/formatters";

function buildListingIcon(listing, isSelected) {
  const urgency = getUrgencyLevel(listing.remaining_seconds);
  const color =
    urgency === "critical" ? "#dc2626" : urgency === "soon" ? "#d97706" : "#1b7a4e";
  const ring = isSelected ? "0 0 0 4px rgba(27,122,78,0.35)" : "0 3px 10px rgba(0,0,0,0.3)";
  const badge = listing.is_bulk ? "B" : `${Math.min(listing.estimated_servings, 99)}`;

  return L.divIcon({
    className: "mm-pin-wrapper",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:${color};color:#fff;font-weight:700;font-size:11px;border:2.5px solid #fff;box-shadow:${ring};">${badge}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

const userLocationIcon = L.divIcon({
  className: "mm-pin-wrapper",
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.22);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export default function DiscoveryMap({
  center,
  radiusKm,
  listings,
  selectedListingId,
  onSelectListing,
  onCenterPick,
  height = 520,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const centerLat = center?.lat ?? HYDERABAD_CENTER.lat;
  const centerLng = center?.lng ?? HYDERABAD_CENTER.lng;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([centerLat, centerLng], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      if (onCenterPick) {
        onCenterPick({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // User search center & radius circle
    if (center?.lat && center?.lng) {
      L.marker([center.lat, center.lng], { icon: userLocationIcon })
        .bindTooltip("Your search location (click map to move)", { direction: "top" })
        .addTo(group);

      L.circle([center.lat, center.lng], {
        radius: (radiusKm || 5) * 1000,
        color: "#1b7a4e",
        fillColor: "#1b7a4e",
        fillOpacity: 0.08,
        weight: 1.5,
        dashArray: "6 6",
      }).addTo(group);

      map.setView([center.lat, center.lng], map.getZoom());
    }

    // Listing pins
    listings.forEach((item) => {
      const marker = L.marker([item.pickup_lat, item.pickup_lng], {
        icon: buildListingIcon(item, item.listing_id === selectedListingId),
      });

      const popupHtml = `
        <div style="min-width:190px;font-family:Inter,sans-serif;">
          <div style="font-weight:700;font-size:13px;margin-bottom:3px;">${item.title}</div>
          <div style="font-size:12px;color:#4b5563;">
            ${item.estimated_servings} est. servings &bull; ${formatCountdown(item.remaining_seconds)}
          </div>
          ${
            item.distance_km !== undefined
              ? `<div style="font-size:12px;color:#1b7a4e;font-weight:600;margin-top:2px;">${item.distance_km} km away &bull; Match ${item.priority_score}</div>`
              : ""
          }
          ${
            item.is_bulk
              ? `<div style="font-size:11px;color:#2563eb;font-weight:600;margin-top:2px;">Verified NGO Bulk Listing</div>`
              : ""
          }
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on("click", () => {
        if (onSelectListing) onSelectListing(item);
      });
      marker.addTo(group);
    });
  }, [center, radiusKm, listings, selectedListingId, onSelectListing]);

  return (
    <div>
      <div ref={containerRef} className="mm-map-container" style={{ height }} />
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small text-muted">
        <div className="d-flex align-items-center gap-3">
          <span>
            <span className="badge rounded-circle p-1 me-1" style={{ background: "#dc2626" }}>
              {" "}
            </span>
            &lt; 1 hr
          </span>
          <span>
            <span className="badge rounded-circle p-1 me-1" style={{ background: "#d97706" }}>
              {" "}
            </span>
            1–3 hrs
          </span>
          <span>
            <span className="badge rounded-circle p-1 me-1" style={{ background: "#1b7a4e" }}>
              {" "}
            </span>
            &gt; 3 hrs
          </span>
          <span>
            <strong className="text-dark">B</strong> = Bulk (Verified NGO)
          </span>
        </div>
        <span>Click anywhere on map to move search center</span>
      </div>
    </div>
  );
}
