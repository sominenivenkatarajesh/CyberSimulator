import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AppShell from './components/layout/AppShell';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPage from './pages/auth/ForgotPage';

import OverviewPage from './pages/dashboard/OverviewPage';
import CoursesPage from './pages/dashboard/CoursesPage';
import CourseDetailPage from './pages/dashboard/CourseDetailPage';
import ChapterRunnerPage from './pages/dashboard/ChapterRunnerPage';
import SimulatorsCatalogPage from './pages/dashboard/SimulatorsCatalogPage';
import DetectionLabPage from './pages/dashboard/DetectionLabPage';
import ProfilePage from './pages/dashboard/ProfilePage';
import PaymentHistoryPage from './pages/dashboard/PaymentHistoryPage';
import LeaderboardPage from './pages/dashboard/LeaderboardPage';
import SettingsPage from './pages/dashboard/SettingsPage';
import SimLabRunnerPage from './pages/simulators/SimLabRunnerPage';
import AcademyPage from './pages/academy/AcademyPage';
import AcademyTopicRunnerPage from './pages/academy/AcademyTopicRunnerPage';
import AcademyCertificatePage from './pages/academy/AcademyCertificatePage';
import AdminLayout from './pages/admin/AdminLayout';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminFeedbackPage from './pages/admin/AdminFeedbackPage';
import AdminRatingsPage from './pages/admin/AdminRatingsPage';
import AdminAuditLogPage from './pages/admin/AdminAuditLogPage';
import AdminContentPage from './pages/admin/AdminContentPage';
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage';
import AdminCoursesAnalyticsPage from './pages/admin/AdminCoursesAnalyticsPage';
import AdminSimulatorsPage from './pages/admin/AdminSimulatorsPage';
import AdminPostersPage from './pages/admin/AdminPostersPage';
import AdminLearningAnalyticsPage from './pages/admin/AdminLearningAnalyticsPage';
import ContactPage from './pages/public/ContactPage';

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
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) {
    return <Navigate to={user?.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }
  return children;
}

function RoleHomeRedirect() {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === 'admin' ? '/admin' : '/dashboard'} replace />;
}

function LearnerHomeRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

function AdminRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050810] text-[#00e5ff] flex items-center justify-center font-mono">INITIALIZING TELEMETRY...</div>;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (user?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route path="/forgot" element={<PublicRoute><ForgotPage /></PublicRoute>} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Protected Dashboard Routes inside AppShell */}
          <Route path="/" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
            <Route index element={<RoleHomeRedirect />} />
            <Route path="dashboard" element={<LearnerHomeRoute><OverviewPage /></LearnerHomeRoute>} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/ransomware-defense" element={<Navigate to="/courses/ransomware" replace />} />
            <Route path="courses/:academyId" element={<AcademyPage />} />
            <Route path="courses/:academyId/topics/:topicId" element={<AcademyTopicRunnerPage />} />
            <Route path="courses/:academyId/certificate" element={<AcademyCertificatePage />} />
            <Route path="courses/:slug/chapters/:chapterId" element={<ChapterRunnerPage />} />
            <Route path="simulators" element={<SimulatorsCatalogPage />} />
            <Route path="detection-lab" element={<DetectionLabPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="payments" element={<PaymentHistoryPage />} />
            <Route path="leaderboard" element={<LeaderboardPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="ransomware-academy" element={<Navigate to="/courses/ransomware" replace />} />
            <Route path="academy/ransomware/*" element={<Navigate to="/courses/ransomware" replace />} />
            <Route path="academy/:academyId" element={<AcademyPage />} />
            <Route path="academy/:academyId/topics/:topicId" element={<AcademyTopicRunnerPage />} />
            <Route path="academy/:academyId/certificate" element={<AcademyCertificatePage />} />
            <Route path="admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="overview" element={<Navigate to="/admin" replace />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="feedback" element={<AdminFeedbackPage />} />
              <Route path="ratings" element={<AdminRatingsPage />} />
              <Route path="audit-log" element={<AdminAuditLogPage />} />
              <Route path="content" element={<AdminContentPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="courses" element={<AdminCoursesAnalyticsPage />} />
              <Route path="simulators" element={<AdminSimulatorsPage />} />
              <Route path="posters" element={<AdminPostersPage />} />
              <Route path="learning" element={<AdminLearningAnalyticsPage />} />
            </Route>
          </Route>

          {/* Full-Screen Cyber Range Labs (Outside AppShell) */}
          <Route path="/simulators/:id" element={<ProtectedRoute><SimLabRunnerPage /></ProtectedRoute>} />
          <Route path="/simulators/:id/briefing" element={<ProtectedRoute><SimLabRunnerPage initialStage="briefing" /></ProtectedRoute>} />

          {/* Legacy URL redirects */}
          <Route path="/dashboard.html" element={<Navigate to="/dashboard" replace />} />
          <Route path="/index.html" element={<Navigate to="/login" replace />} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />

          {/* Fallback */}
          <Route path="*" element={<RoleHomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}
