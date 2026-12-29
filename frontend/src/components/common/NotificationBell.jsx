import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../services/api";
import { formatKarachiDateTime } from "../../utils/formatters";

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get("/notifications");
      setItems(res.data.notifications || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // Quietly ignore transient polling failures
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 20000);
    return () => clearInterval(interval);
  }, [loadNotifications]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) =>
        prev.map((n) => (n.notification_id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div className="position-relative" ref={dropdownRef}>
      <button
        type="button"
        className="btn btn-light btn-sm position-relative border"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadNotifications();
        }}
        aria-label="In-app notifications"
      >
        <i className="bi bi-bell" />
        {unreadCount > 0 && (
          <span
            className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
            style={{ fontSize: "0.65rem" }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="mm-card position-absolute end-0 mt-2 shadow-lg"
          style={{ width: 340, maxWidth: "90vw", zIndex: 1050 }}
        >
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
            <span className="fw-semibold small">
              In-App Alerts {unreadCount > 0 ? `(${unreadCount})` : ""}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none"
                onClick={markAllRead}
              >
                Mark all read
              </button>
            )}
          </div>
          <div style={{ maxHeight: 340, overflowY: "auto" }}>
            {items.length === 0 ? (
              <div className="p-4 text-center text-muted small">
                <i className="bi bi-bell-slash d-block fs-4 mb-1" />
                No notifications yet.
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.notification_id}
                  className={`px-3 py-2 border-bottom ${!n.is_read ? "bg-light" : ""}`}
                  style={{ cursor: "pointer" }}
                  onClick={() => !n.is_read && markRead(n.notification_id)}
                >
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <span className="fw-semibold small">{n.title}</span>
                    {!n.is_read && (
                      <span
                        className="rounded-circle d-inline-block mt-1 flex-shrink-0"
                        style={{ width: 8, height: 8, backgroundColor: "var(--mm-primary)" }}
                      />
                    )}
                  </div>
                  <p className="mb-1 text-muted" style={{ fontSize: "0.8rem" }}>
                    {n.message}
                  </p>
                  <span className="text-muted" style={{ fontSize: "0.7rem" }}>
                    {formatKarachiDateTime(n.created_at)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
