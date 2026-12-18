import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import LandingPage from "./pages/LandingPage"
import LoginPage from "./pages/LoginPage"
import NotFoundPage from "./pages/NotFoundPage"
import { DashboardShell } from "./components/dashboard/dashboard-shell"
import { getHomeRouteForRole, useAuth } from "./lib/auth"

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, isCheckingSession, user } = useAuth()
  const location = useLocation()

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Verifying your session...
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to={getHomeRouteForRole(user?.role)} replace />
  }

  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage initialMode="login" />} />
      <Route path="/register" element={<LoginPage initialMode="register" />} />
      <Route path="/forgot-password" element={<Navigate to="/login" replace />} />
      <Route path="/reset-password" element={<Navigate to="/login" replace />} />
      <Route path="/verify-otp" element={<Navigate to="/login" replace />} />

      <Route path="/dashboard" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Dashboard" /></ProtectedRoute>} />
      <Route path="/ai-doubt-solver" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="AI Doubt Solver" /></ProtectedRoute>} />
      <Route path="/knowledge-base" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Knowledge Base" /></ProtectedRoute>} />
      <Route path="/ai-quizzes" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="AI Quizzes" /></ProtectedRoute>} />
      <Route path="/teachers" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Teachers" /></ProtectedRoute>} />
      <Route path="/live-classes" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Live Classes" /></ProtectedRoute>} />
      <Route path="/study-groups" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Study Groups" /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Analytics" /></ProtectedRoute>} />
      <Route path="/achievements" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Achievements" /></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute allowedRoles={["student"]}><DashboardShell initialTab="Notifications" /></ProtectedRoute>} />

      <Route path="/teacher" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Dashboard" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/content" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="My Content" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/session-requests" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Session Requests" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/live-classes" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Live Classes" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/students" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Students" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/recommendations" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Recommendations" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/reviews" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Reviews" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/analytics" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Analytics" demoRole="teacher" /></ProtectedRoute>} />
      <Route path="/teacher/notifications" element={<ProtectedRoute allowedRoles={["teacher"]}><DashboardShell initialTab="Notifications" demoRole="teacher" /></ProtectedRoute>} />

      <Route path="/admin" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="Dashboard" demoRole="admin" /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="User Management" demoRole="admin" /></ProtectedRoute>} />
      <Route path="/admin/moderation" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="Content Moderation" demoRole="admin" /></ProtectedRoute>} />
      <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="Reports" demoRole="admin" /></ProtectedRoute>} />
      <Route path="/admin/audit-logs" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="Audit Logs" demoRole="admin" /></ProtectedRoute>} />
      <Route path="/admin/knowledge-base" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="Knowledge Base" demoRole="admin" /></ProtectedRoute>} />
      <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={["admin"]}><DashboardShell initialTab="Notifications" demoRole="admin" /></ProtectedRoute>} />

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
