import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  HYDERABAD_AREAS,
  HYDERABAD_CENTER,
  getBrowserLocation,
  reverseGeocode,
  searchAddress,
} from "../../services/geocoding";

const pinIcon = L.divIcon({
  className: "mm-pin-wrapper",
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#1b7a4e;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

/**
 * Interactive free OpenStreetMap + Nominatim location picker.
 * Supports: (1) Free address search, (2) Browser Geolocation, (3) Hyderabad area presets,
 * and (4) Direct map click / draggable pin with automatic reverse geocoding.
 */
export default function LocationPickerMap({
  lat,
  lng,
  address,
  onLocationChange,
  height = 260,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");

  const resolvedLat = Number(lat) || HYDERABAD_CENTER.lat;
  const resolvedLng = Number(lng) || HYDERABAD_CENTER.lng;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([resolvedLat, resolvedLng], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([resolvedLat, resolvedLng], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    const handlePinMove = async (newLat, newLng) => {
      const addr = await reverseGeocode(newLat, newLng);
      onLocationChange({
        lat: Number(newLat.toFixed(6)),
        lng: Number(newLng.toFixed(6)),
        address: addr,
      });
    };

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      handlePinMove(pos.lat, pos.lng);
    });

    map.on("click", (e) => {
      marker.setLatLng(e.latlng);
      handlePinMove(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current && lat && lng) {
      const target = [Number(lat), Number(lng)];
      markerRef.current.setLatLng(target);
      mapRef.current.setView(target, Math.max(mapRef.current.getZoom(), 14));
    }
  }, [lat, lng]);

  const handleSearch = async () => {
    if (query.trim().length < 3) return;
    setSearching(true);
    setGeoMessage("");
    try {
      const matches = await searchAddress(query);
      setResults(matches);
      if (matches.length === 0) {
        setGeoMessage("No exact match found. Try a nearby landmark or click directly on the map.");
      }
    } catch (err) {
      setGeoMessage(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = async () => {
    setGeoMessage("");
    try {
      const coords = await getBrowserLocation();
      const addr = await reverseGeocode(coords.lat, coords.lng);
      onLocationChange({ lat: coords.lat, lng: coords.lng, address: addr });
    } catch (err) {
      setGeoMessage(err.message);
    }
  };

  const handleSelectArea = (area) => {
    setResults([]);
    setGeoMessage("");
    onLocationChange({ lat: area.lat, lng: area.lng, address: `${area.name}, Hyderabad` });
  };

  return (
    <div>
      <div className="input-group input-group-sm mb-2">
        <input
          type="text"
          className="form-control"
          placeholder="Search street or landmark in Hyderabad (free OSM lookup)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
        />
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={handleSearch}
          disabled={searching}
        >
          {searching ? "Searching..." : "Search"}
        </button>
        <button
          type="button"
          className="btn btn-mm-outline"
          onClick={handleUseMyLocation}
          title="Use Browser Geolocation"
        >
          <i className="bi bi-crosshair me-1" /> Locate Me
        </button>
      </div>

      {results.length > 0 && (
        <div className="list-group mb-2 shadow-sm">
          {results.map((item, idx) => (
            <button
              key={`${item.lat}-${item.lng}-${idx}`}
              type="button"
              className="list-group-item list-group-item-action small py-2"
              onClick={() => {
                setResults([]);
                setQuery("");
                onLocationChange({ lat: item.lat, lng: item.lng, address: item.label });
              }}
            >
              <i className="bi bi-geo-alt text-success me-1" />
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="d-flex flex-wrap gap-1 mb-2">
        <span className="small text-muted me-1 align-self-center">Quick areas:</span>
        {HYDERABAD_AREAS.map((area) => (
          <button
            key={area.name}
            type="button"
            className="btn btn-light border btn-sm py-0 px-2"
            style={{ fontSize: "0.75rem" }}
            onClick={() => handleSelectArea(area)}
          >
            {area.name.split(" (")[0]}
          </button>
        ))}
      </div>

      {geoMessage && (
        <div className="alert alert-warning py-1 px-2 small mb-2">{geoMessage}</div>
      )}

      <div ref={containerRef} className="mm-map-container" style={{ height }} />

      <div className="d-flex justify-content-between align-items-center mt-1 small text-muted">
        <span>
          <i className="bi bi-hand-index-thumb me-1" />
          Click map or drag pin to refine pickup point.
        </span>
        <span className="mm-tabular">
          {resolvedLat.toFixed(5)}, {resolvedLng.toFixed(5)}
        </span>
      </div>
      {address && (
        <div className="small text-success mt-1 text-truncate">
          <i className="bi bi-check-circle me-1" />
          {address}
        </div>
      )}
    </div>
  );
}
