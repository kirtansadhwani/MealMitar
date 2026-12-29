import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLE_LABELS } from "../../utils/formatters";
import { getHomePathForRole } from "./ProtectedRoute";
import NotificationBell from "../common/NotificationBell";

const CENTER_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/about", label: "About" },
  { to: "/achievements", label: "Achievements" },
  { to: "/partners", label: "Partners" },
  { to: "/volunteer", label: "Volunteer" },
  { to: "/team", label: "Team" },
];

export default function Navbar({ onOpenDonateModal }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <nav className={`navbar navbar-expand-lg sticky-top mm-navbar ${scrolled ? "mm-navbar-scrolled" : ""}`}>
      <div className="container py-1">
        {/* Brand Emblem + Tagline (Left) */}
        <Link className="navbar-brand d-flex align-items-center gap-2 text-decoration-none" to="/">
          <span
            className="d-inline-flex align-items-center justify-content-center rounded-3 text-white shadow-sm"
            style={{
              width: 40,
              height: 40,
              background: "linear-gradient(135deg, #1b6b4a 0%, #145339 100%)",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 21s-7-4.5-9-9.5C1.5 7.7 4.2 4.5 7.5 4.5c2 0 3.5 1 4.5 2.4 1-1.4 2.5-2.4 4.5-2.4 3.3 0 6 3.2 4.5 7-2 5-9 9.5-9 9.5z"
                fill="#F59E0B"
              />
              <path
                d="M8.5 12.2c1.2 1.3 2.3 1.9 3.5 1.9s2.3-.6 3.5-1.9"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div className="d-flex flex-column lh-1">
            <span className="mm-heading fw-extrabold fs-5 text-dark">
              Meal<span style={{ color: "var(--mm-primary)" }}>Mitar</span>
            </span>
            <span
              className="text-muted d-none d-sm-inline"
              style={{ fontSize: "0.7rem", letterSpacing: "0.01em" }}
            >
              Rescuing Food, Restoring Dignity
            </span>
          </div>
        </Link>

        <button
          className="navbar-toggler border-0"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mmNavbar"
          aria-controls="mmNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mmNavbar">
          {/* Center Navigation Links with Animated Hover Underline & Active Indicator */}
          <ul className="navbar-nav mx-auto my-2 my-lg-0 gap-1 align-items-lg-center">
            {CENTER_LINKS.map((item) => (
              <li className="nav-item" key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `mm-nav-link ${isActive ? "active" : ""}`}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Right Action Buttons */}
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-mm-saffron btn-sm px-3 py-2 rounded-3 d-inline-flex align-items-center gap-1"
              onClick={onOpenDonateModal}
            >
              <i className="bi bi-box2-heart-fill" />
              Donate Food
            </button>

            {user ? (
              <>
                <NotificationBell />
                <div className="dropdown">
                  <button
                    className="btn btn-mm-outline btn-sm py-2 px-3 rounded-3 dropdown-toggle d-inline-flex align-items-center gap-1"
                    type="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    <i className="bi bi-person-circle" />
                    <span className="d-none d-xl-inline">{user.full_name.split(" ")[0]}</span>
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end shadow-sm border mt-2">
                    <li className="px-3 py-2 border-bottom">
                      <div className="fw-bold small">{user.full_name}</div>
                      <div className="text-muted" style={{ fontSize: "0.74rem" }}>
                        {ROLE_LABELS[user.role] || user.role}
                      </div>
                    </li>
                    <li>
                      <Link className="dropdown-item small" to={getHomePathForRole(user.role)}>
                        <i className="bi bi-speedometer2 me-2 text-success" />
                        My Role Dashboard
                      </Link>
                    </li>
                    {(user.role === "RECIPIENT" || user.role === "NGO") && (
                      <>
                        <li>
                          <Link className="dropdown-item small" to="/discover">
                            <i className="bi bi-geo-alt me-2 text-success" />
                            Live Rescue Map
                          </Link>
                        </li>
                        <li>
                          <Link className="dropdown-item small" to="/claims">
                            <i className="bi bi-bookmark-check me-2 text-success" />
                            My Active Claims
                          </Link>
                        </li>
                      </>
                    )}
                    {user.role === "NGO" && (
                      <li>
                        <Link className="dropdown-item small" to="/ngo/verification">
                          <i className="bi bi-patch-check me-2 text-primary" />
                          NGO Verification
                        </Link>
                      </li>
                    )}
                    {user.role === "DONOR" && (
                      <li>
                        <Link className="dropdown-item small" to="/donor/new">
                          <i className="bi bi-plus-circle me-2 text-success" />
                          Full Listing Form
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link className="dropdown-item small" to="/history">
                        <i className="bi bi-clock-history me-2 text-muted" />
                        Donation History
                      </Link>
                    </li>
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button
                        type="button"
                        className="dropdown-item small text-danger"
                        onClick={handleLogout}
                      >
                        <i className="bi bi-box-arrow-right me-2" />
                        Sign Out
                      </button>
                    </li>
                  </ul>
                </div>
              </>
            ) : (
              <Link
                className="btn btn-mm-outline btn-sm px-3 py-2 rounded-3"
                to="/login"
              >
                Log In / Sign Up
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
