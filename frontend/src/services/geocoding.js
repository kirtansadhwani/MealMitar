/**
 * Free Geocoding Utility using OpenStreetMap Nominatim + Hyderabad Presets.
 * Zero paid API keys required; includes manual pin-drop fallback (SRS TBD-03 / FR-MAT-008).
 */

export const HYDERABAD_CENTER = {
  lat: 25.396,
  lng: 68.3578,
  label: "Hyderabad, Sindh",
};

export const HYDERABAD_AREAS = [
  { name: "Latifabad Unit 7 (Autobahn Rd)", lat: 25.3712, lng: 68.3536 },
  { name: "Qasimabad (Wadhu Wah Rd)", lat: 25.3982, lng: 68.3348 },
  { name: "Saddar Bazaar", lat: 25.396, lng: 68.368 },
  { name: "Thandi Sarak / SZABIST Area", lat: 25.3855, lng: 68.3522 },
  { name: "Hirabad", lat: 25.4051, lng: 68.3694 },
  { name: "Citizen Colony", lat: 25.3941, lng: 68.3422 },
];

export async function searchAddress(query) {
  const trimmed = (query || "").trim();
  if (trimmed.length < 3) return [];

  // Bias search towards Hyderabad, Sindh, Pakistan via viewbox
  const params = new URLSearchParams({
    q: trimmed.toLowerCase().includes("hyderabad") ? trimmed : `${trimmed}, Hyderabad, Sindh, Pakistan`,
    format: "json",
    addressdetails: "1",
    countrycodes: "pk",
    limit: "5",
    viewbox: "68.25,25.48,68.45,25.30",
  });

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error("Geocoding lookup temporarily unavailable.");
  const items = await res.json();
  return items.map((item) => ({
    label: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
  }));
}

export async function reverseGeocode(lat, lng) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: "json",
    zoom: "16",
  });
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    const data = await res.json();
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Browser geolocation is not supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        }),
      () =>
        reject(
          new Error(
            "Location permission denied or unavailable. Please choose a Hyderabad neighborhood or drop a pin on the map."
          )
        ),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}
