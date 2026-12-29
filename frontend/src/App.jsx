import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/layout/Navbar";
import SafetyDisclaimerBanner from "./components/layout/SafetyDisclaimerBanner";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import DonateFoodModal from "./components/listings/DonateFoodModal";

import LandingPage from "./pages/public/LandingPage";
import AboutPage from "./pages/public/AboutPage";
import AchievementsPage from "./pages/public/AchievementsPage";
import PartnersPage from "./pages/public/PartnersPage";
import VolunteerPage from "./pages/public/VolunteerPage";
import TeamPage from "./pages/public/TeamPage";
import LoginPage from "./pages/public/LoginPage";
import RegisterPage from "./pages/public/RegisterPage";
import DonorDashboard from "./pages/donor/DonorDashboard";
import ListingFormPage from "./pages/donor/ListingFormPage";
import DiscoverPage from "./pages/discovery/DiscoverPage";
import MyClaimsPage from "./pages/discovery/MyClaimsPage";
import NgoVerificationPage from "./pages/ngo/NgoVerificationPage";
import VolunteerDashboard from "./pages/volunteer/VolunteerDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import HistoryPage from "./pages/impact/HistoryPage";

export default function App() {
  const [donateModalOpen, setDonateModalOpen] = useState(false);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="d-flex flex-column min-vh-100">
          <Navbar onOpenDonateModal={() => setDonateModalOpen(true)} />
          <main className="flex-grow-1">
            <Routes>
              {/* 5 Public Multi-Page Navigation Routes */}
              <Route
                path="/"
                element={<LandingPage onOpenDonateModal={() => setDonateModalOpen(true)} />}
              />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/achievements" element={<AchievementsPage />} />
              <Route path="/partners" element={<PartnersPage />} />
              <Route path="/volunteer" element={<VolunteerPage />} />
              <Route path="/team" element={<TeamPage />} />

              {/* Auth Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Donor Routes */}
              <Route
                path="/donor/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["DONOR"]}>
                    <DonorDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/donor/new"
                element={
                  <ProtectedRoute allowedRoles={["DONOR"]}>
                    <ListingFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/donor/edit/:listingId"
                element={
                  <ProtectedRoute allowedRoles={["DONOR"]}>
                    <ListingFormPage />
                  </ProtectedRoute>
                }
              />

              {/* Discovery & Claims Routes */}
              <Route
                path="/discover"
                element={
                  <ProtectedRoute allowedRoles={["RECIPIENT", "NGO", "ADMIN"]}>
                    <DiscoverPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/claims"
                element={
                  <ProtectedRoute allowedRoles={["RECIPIENT", "NGO"]}>
                    <MyClaimsPage />
                  </ProtectedRoute>
                }
              />

              {/* NGO Verification */}
              <Route
                path="/ngo/verification"
                element={
                  <ProtectedRoute allowedRoles={["NGO"]}>
                    <NgoVerificationPage />
                  </ProtectedRoute>
                }
              />

              {/* Volunteer Portal */}
              <Route
                path="/volunteer/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["VOLUNTEER"]}>
                    <VolunteerDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Admin Console */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={["ADMIN"]}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Shared Authenticated History */}
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <HistoryPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <SafetyDisclaimerBanner />
          <DonateFoodModal
            open={donateModalOpen}
            onClose={() => setDonateModalOpen(false)}
          />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
