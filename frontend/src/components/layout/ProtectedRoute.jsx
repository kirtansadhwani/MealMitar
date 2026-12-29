import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function getHomePathForRole(role) {
  switch (role) {
    case "DONOR":
      return "/donor/dashboard";
    case "RECIPIENT":
    case "NGO":
      return "/discover";
    case "VOLUNTEER":
      return "/volunteer/dashboard";
    case "ADMIN":
      return "/admin";
    default:
      return "/";
  }
}

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-success" role="status" />
        <p className="text-muted mt-2 mb-0">Loading your MealMitar session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
}
