const PK_TIMEZONE = "Asia/Karachi";

export function formatKarachiDateTime(isoString) {
  if (!isoString) return "—";
  try {
    return new Intl.DateTimeFormat("en-PK", {
      timeZone: PK_TIMEZONE,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function getRemainingSeconds(isoDeadline) {
  if (!isoDeadline) return 0;
  return Math.max(0, Math.floor((new Date(isoDeadline).getTime() - Date.now()) / 1000));
}

export function formatCountdown(seconds) {
  if (seconds <= 0) return "Expired";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs >= 1) {
    return `${hrs}h ${mins}m left`;
  }
  if (mins >= 1) {
    return `${mins}m ${secs}s left`;
  }
  return `${secs}s left`;
}

export function getUrgencyLevel(seconds) {
  if (seconds <= 3600) return "critical"; // <= 1 hr
  if (seconds <= 10800) return "soon"; // 1 - 3 hrs
  return "normal"; // > 3 hrs
}

export const CONDITION_LABELS = {
  FRESHLY_COOKED: "Freshly Cooked",
  PACKAGED_SEALED: "Packaged & Sealed",
  BAKERY_DAY_OLD: "Bakery (Same/Next Day)",
  REFRIGERATED: "Refrigerated",
  RAW_PRODUCE: "Fresh Produce",
};

export const ROLE_LABELS = {
  DONOR: "Donor",
  RECIPIENT: "Individual Recipient",
  NGO: "NGO / Charity",
  VOLUNTEER: "Volunteer",
  ADMIN: "Administrator",
};
