import { useEffect, useRef } from "react";
import L from "leaflet";
import { HYDERABAD_CENTER } from "../../services/geocoding";

const pickupIcon = L.divIcon({
  className: "mm-pin-wrapper",
  html: `<div style="background:#1b7a4e;color:#fff;font-weight:700;font-size:11px;padding:3px 7px;border-radius:12px;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);white-space:nowrap;">Pickup</div>`,
  iconSize: [58, 24],
  iconAnchor: [29, 12],
});

const dropoffIcon = L.divIcon({
  className: "mm-pin-wrapper",
  html: `<div style="background:#2563eb;color:#fff;font-weight:700;font-size:11px;padding:3px 7px;border-radius:12px;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);white-space:nowrap;">Drop-off</div>`,
  iconSize: [64, 24],
  iconAnchor: [32, 12],
});

export default function HandoffRouteMap({
  pickupLat,
  pickupLng,
  dropoffLat,
  dropoffLng,
  height = 200,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const pLat = Number(pickupLat) || HYDERABAD_CENTER.lat;
    const pLng = Number(pickupLng) || HYDERABAD_CENTER.lng;
    const map = L.map(containerRef.current).setView([pLat, pLng], 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const points = [[pLat, pLng]];
    L.marker([pLat, pLng], { icon: pickupIcon }).addTo(map);

    if (dropoffLat && dropoffLng) {
      const dLat = Number(dropoffLat);
      const dLng = Number(dropoffLng);
      points.push([dLat, dLng]);
      L.marker([dLat, dLng], { icon: dropoffIcon }).addTo(map);
      L.polyline(points, { color: "#2563eb", weight: 3, dashArray: "6 6" }).addTo(map);
    }

    if (points.length === 2) {
      map.fitBounds(points, { padding: [30, 30] });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [pickupLat, pickupLng, dropoffLat, dropoffLng]);

  return <div ref={containerRef} className="mm-map-container" style={{ height }} />;
}
