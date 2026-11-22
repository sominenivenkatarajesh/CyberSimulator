import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppShell from './components/layout/AppShell';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPage from './pages/auth/ForgotPage';

import OverviewPage from './pages/dashboard/OverviewPage';
import CoursesPage from './pages/dashboard/CoursesPage';
import CourseDetailPage from './pages/dashboard/CourseDetailPage';
import ChapterRunnerPage from './pages/dashboard/ChapterRunnerPage';
import SimulatorsCatalogPage from './pages/dashboard/SimulatorsCatalogPage';
import ThreatMapPage from './pages/dashboard/ThreatMapPage';
import DetectionLabPage from './pages/dashboard/DetectionLabPage';
import ProfilePage from './pages/dashboard/ProfilePage';
import LeaderboardPage from './pages/dashboard/LeaderboardPage';
import SettingsPage from './pages/dashboard/SettingsPage';
import SimLabRunnerPage from './pages/simulators/SimLabRunnerPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050810] text-[#00e5ff] flex items-center justify-center font-mono">INITIALIZING TELEMETRY...</div>;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route path="/forgot" element={<PublicRoute><ForgotPage /></PublicRoute>} />

          {/* Protected Dashboard Routes inside AppShell */}
          <Route path="/" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<OverviewPage />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/:slug" element={<CourseDetailPage />} />
            <Route path="courses/:slug/chapters/:chapterId" element={<ChapterRunnerPage />} />
            <Route path="simulators" element={<SimulatorsCatalogPage />} />
            <Route path="threat-map" element={<ThreatMapPage />} />
            <Route path="detection-lab" element={<DetectionLabPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="leaderboard" element={<LeaderboardPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Full-Screen Cyber Range Labs (Outside AppShell) */}
          <Route path="/simulators/:id" element={<ProtectedRoute><SimLabRunnerPage /></ProtectedRoute>} />
          <Route path="/simulators/:id/briefing" element={<ProtectedRoute><SimLabRunnerPage initialStage="briefing" /></ProtectedRoute>} />

          {/* Legacy URL redirects */}
          <Route path="/dashboard.html" element={<Navigate to="/dashboard" replace />} />
          <Route path="/index.html" element={<Navigate to="/login" replace />} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
