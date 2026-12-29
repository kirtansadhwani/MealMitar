import { useEffect, useState } from "react";
import {
  formatCountdown,
  getRemainingSeconds,
  getUrgencyLevel,
} from "../../utils/formatters";

export default function UrgencyBadge({ deadlineIso, prefix = "" }) {
  const [seconds, setSeconds] = useState(() => getRemainingSeconds(deadlineIso));

  useEffect(() => {
    setSeconds(getRemainingSeconds(deadlineIso));
    const timer = setInterval(() => {
      setSeconds(getRemainingSeconds(deadlineIso));
    }, 1000);
    return () => clearInterval(timer);
  }, [deadlineIso]);

  const level = getUrgencyLevel(seconds);
  const badgeClass =
    level === "critical"
      ? "mm-badge-critical"
      : level === "soon"
        ? "mm-badge-soon"
        : "mm-badge-normal";

  return (
    <span className={`badge rounded-pill mm-tabular px-2 py-1 ${badgeClass}`}>
      <i className="bi bi-clock me-1" />
      {prefix}
      {formatCountdown(seconds)}
    </span>
  );
}
