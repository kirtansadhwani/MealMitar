/**
 * Automated Shelf-Life & Freshness Window Utility (expiryUtils.js).
 * Computes recommended collection deadlines from Food Category + Time Prepared
 * for warm Hyderabad weather conditions. Always accompanies SRS Section 5.2
 * intermediary notice (informational timing guidance, not laboratory certification).
 */

export const CATEGORY_SHELF_LIFE_HOURS = {
  "Cooked Meals": 3,
  "Event Catering Surplus": 3,
  "Dairy & Refrigerated": 4,
  "Bakery & Bread": 8,
  "Fresh Produce": 12,
  "Packaged Dry Goods": 48,
};

export function formatLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function getShelfLifeHours(categoryName) {
  if (!categoryName) return 3;
  return CATEGORY_SHELF_LIFE_HOURS[categoryName] ?? 4;
}

/**
 * Calculate recommended collection deadline (local datetime-local string)
 * from `preparedAtLocal` + category shelf-life hours, ensuring it is always in the future.
 */
export function computeRecommendedDeadline(categoryName, preparedAtLocal) {
  const hours = getShelfLifeHours(categoryName);
  const baseMs = preparedAtLocal ? new Date(preparedAtLocal).getTime() : Date.now();
  const safeBaseMs = Number.isNaN(baseMs) ? Date.now() : baseMs;
  const computedMs = safeBaseMs + hours * 3600 * 1000;
  // Minimum 30 minutes from now if prepared earlier
  const effectiveMs = Math.max(computedMs, Date.now() + 30 * 60 * 1000);
  return {
    deadlineLocal: formatLocalInputValue(new Date(effectiveMs)),
    shelfLifeHours: hours,
    isPastWindow: computedMs <= Date.now(),
  };
}

export function evaluateFreshnessStatus(collectionDeadlineIso) {
  if (!collectionDeadlineIso) {
    return { expired: true, level: "critical", label: "Expired", remainingSeconds: 0 };
  }
  const remainingSeconds = Math.max(
    0,
    Math.floor((new Date(collectionDeadlineIso).getTime() - Date.now()) / 1000)
  );
  if (remainingSeconds <= 0) {
    return { expired: true, level: "critical", label: "Expired", remainingSeconds: 0 };
  }
  if (remainingSeconds <= 3600) {
    return { expired: false, level: "critical", label: "Urgent (< 1h)", remainingSeconds };
  }
  if (remainingSeconds <= 10800) {
    return { expired: false, level: "soon", label: "Soon (1–3h)", remainingSeconds };
  }
  return { expired: false, level: "normal", label: "Fresh Window", remainingSeconds };
}
