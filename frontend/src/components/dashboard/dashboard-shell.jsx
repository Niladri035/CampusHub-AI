import { useState, useEffect } from "react"
import { usePathname } from "@/lib/router-compat"
import { DashboardSidebar } from "./dashboard-sidebar"
import { DashboardTopbar } from "./dashboard-topbar"
import { StudentDashboard } from "./student-dashboard"
import { TeacherDashboard } from "./teacher-dashboard"
import { AdminDashboard } from "./admin-dashboard"
import { DoubtSolver } from "./doubt-solver"
import { NotificationsView } from "./notifications-view"
import { KnowledgeBaseView } from "./knowledge-base-view"
import { AiQuizzesView } from "./ai-quizzes-view"
import { TeachersView } from "./teachers-view"
import { LiveClassesView } from "./live-classes-view"
import { StudyGroupsView } from "./study-groups-view"
import { AnalyticsView } from "./analytics-view"
import { AchievementsView } from "./achievements-view"
import { AdminUserManagement } from "./admin-user-management"
import { AdminContentModeration } from "./admin-content-moderation"
import { AdminReportsAnalytics } from "./admin-reports"
import { AdminAuditLogs } from "./admin-audit-logs"
import { BackendView } from "./backend-view"
import { roleMeta } from "@/lib/dashboard-data"
import { useAuth } from "@/lib/auth"
import {
  User,
  Settings,
  HelpCircle,
  CheckCircle2,
} from "lucide-react"

export function DashboardShell({ initialTab, demoRole }) {
  const pathname = usePathname()
  const { user: authUser } = useAuth()
  const activeRole = authUser?.role || demoRole || "student"
  const fallbackMeta = roleMeta[activeRole] || roleMeta.student
  const user = {
    ...fallbackMeta,
    ...(authUser || {}),
    detail: authUser?.department || fallbackMeta.detail,
    studentId: authUser?.userCode || fallbackMeta.studentId,
  }
  const [overrideTab, setOverrideTab] = useState(null)
  const [autoJoinCode, setAutoJoinCode] = useState("")
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [knowledgeSearch, setKnowledgeSearch] = useState("")

  const handleNavigate = (tab, options = {}) => {
    if (options?.roomCode) {
      setAutoJoinCode(options.roomCode)
    }
    setOverrideTab(tab)
  }

  const handleSearch = (query) => {
    setKnowledgeSearch(query)
    handleNavigate("Knowledge Base")
  }

  // Derive current tab from pathname or fallback to initialTab / overrideTab
  const getActiveTab = () => {
    if (overrideTab) return overrideTab
    if (pathname === "/admin") return "Dashboard"
    if (pathname === "/admin/users") return "User Management"
    if (pathname === "/admin/moderation") return "Content Moderation"
    if (pathname === "/admin/reports") return "Reports"
    if (pathname === "/admin/audit-logs") return "Audit Logs"
    if (pathname === "/admin/knowledge-base") return "Knowledge Base"
    if (pathname === "/admin/notifications") return "Notifications"
    if (pathname === "/teacher") return "Dashboard"
    if (pathname === "/teacher/content") return "My Content"
    if (pathname === "/teacher/session-requests") return "Session Requests"
    if (pathname === "/teacher/live-classes") return "Live Classes"
    if (pathname === "/teacher/students") return "Students"
    if (pathname === "/teacher/recommendations") return "Recommendations"
    if (pathname === "/teacher/reviews") return "Reviews"
    if (pathname === "/teacher/analytics") return "Analytics"
    if (pathname === "/teacher/notifications") return "Notifications"
    if (pathname === "/ai-doubt-solver") return "AI Doubt Solver"
    if (pathname === "/knowledge-base") return "Knowledge Base"
    if (pathname === "/ai-quizzes") return "AI Quizzes"
    if (pathname === "/teachers") return activeRole === "admin" ? "User Management" : "Teachers"
    if (pathname === "/live-classes") return "Live Classes"
    if (pathname === "/study-groups") return "Study Groups"
    if (pathname === "/analytics") return activeRole === "admin" ? "Reports" : "Analytics"
    if (pathname === "/achievements") return "Achievements"
    if (pathname === "/notifications") return "Notifications"
    if (initialTab) return initialTab
    return "Dashboard"
  }

  const activeTab = getActiveTab()

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <DashboardSidebar
        role={activeRole}
        activeTab={activeTab}
        onSelectTab={handleNavigate}
        isOpen={sidebarOpen}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col transition-all duration-300">
        <DashboardTopbar
          role={activeRole}
          onNavigate={handleNavigate}
          onSearch={handleSearch}
          activeTab={activeTab}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6">
          {activeRole === "teacher" && (
            <TeacherDashboard activeTab={activeTab} onNavigate={handleNavigate} />
          )}

          {/* ─── SHARED & AI ASSISTANT ─── */}
          {activeRole !== "teacher" && (activeTab === "AI Doubt Solver" || activeTab === "Recommendations") && (
            <DoubtSolver onNavigate={handleNavigate} />
          )}

          {/* ─── KNOWLEDGE BASE ─── */}
          {activeRole !== "teacher" && (activeTab === "Knowledge Base" || activeTab === "My Content") && (
            <KnowledgeBaseView initialSearch={knowledgeSearch} />
          )}

          {/* ─── AI QUIZZES (Student) ─── */}
          {activeRole !== "teacher" && activeTab === "AI Quizzes" && (
            <AiQuizzesView onNavigate={handleNavigate} />
          )}

          {/* ─── LIVE VIDEO CLASSES & AI RECAP ─── */}
          {activeTab === "Live Classes" && (
            <LiveClassesView
              autoJoinCode={autoJoinCode}
              onAutoJoined={() => setAutoJoinCode("")}
            />
          )}

          {/* ─── FACULTY & TEACHERS (Student / Teacher) ─── */}
          {(activeTab === "Teachers" || activeTab === "Students") && activeRole === "student" && (
            <TeachersView onNavigate={handleNavigate} />
          )}

          {/* ─── STUDY GROUPS (Student / Teacher) ─── */}
          {(activeTab === "Study Groups" || activeTab === "Session Requests") && activeRole === "student" && (
            <StudyGroupsView />
          )}

          {/* ─── ANALYTICS (Student) ─── */}
          {activeTab === "Analytics" && activeRole === "student" && (
            <AnalyticsView onNavigate={handleNavigate} />
          )}

          {/* ─── ACHIEVEMENTS / REVIEWS (Student / Teacher) ─── */}
          {(activeTab === "Achievements" || activeTab === "Reviews") && activeRole === "student" && (
            <AchievementsView onNavigate={handleNavigate} />
          )}

          {/* ─── NOTIFICATIONS (Student / Teacher / Admin) ─── */}
          {activeTab === "Notifications" && activeRole !== "teacher" && (
            <NotificationsView onNavigate={handleNavigate} />
          )}

          {/* ─── ADMIN VIEWS ─── */}
          {(activeTab === "User Management" || (activeTab === "Teachers" && activeRole === "admin")) && (
            <AdminUserManagement />
          )}

          {activeTab === "Content Moderation" && (
            <AdminContentModeration />
          )}

          {(activeTab === "Reports" || (activeTab === "Analytics" && activeRole === "admin")) && (
            <AdminReportsAnalytics />
          )}

          {activeTab === "Audit Logs" && (
            <AdminAuditLogs />
          )}

          {activeTab === "Backend" && (
            <BackendView />
          )}

          {/* ─── PROFILE ─── */}
          {activeTab === "Profile" && (
            <div className="max-w-3xl space-y-6">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-primary text-2xl font-bold text-primary-foreground shadow-md">
                    {user?.initials || "AS"}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground">{user?.name || "Aarav Sharma"}</h2>
                    <p className="text-sm text-muted-foreground">{user?.detail || "B.Tech Computer Science · Semester 5"}</p>
                    <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" /> Active Member ({activeRole})
                    </span>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/80 p-3.5 bg-muted/20">
                    <p className="text-xs text-muted-foreground">User / ID</p>
                    <p className="text-sm font-semibold text-foreground">{user?.studentId || "STU-2026-0842"}</p>
                  </div>
                  <div className="rounded-xl border border-border/80 p-3.5 bg-muted/20">
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="text-sm font-semibold text-foreground">{user?.email || "aarav.sharma@student.univ.edu"}</p>
                  </div>
                  <div className="rounded-xl border border-border/80 p-3.5 bg-muted/20">
                    <p className="text-xs text-muted-foreground">System Role</p>
                    <p className="text-sm font-semibold text-foreground capitalize">{activeRole}</p>
                  </div>
                  <div className="rounded-xl border border-border/80 p-3.5 bg-muted/20">
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Active & Verified</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── SETTINGS ─── */}
          {activeTab === "Settings" && (
            <div className="max-w-3xl space-y-6">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center gap-3 pb-4 border-b border-border">
                  <Settings className="size-5 text-primary" />
                  <h2 className="text-lg font-bold text-foreground">Account & System Settings</h2>
                </div>
                <div className="space-y-4 pt-4">
                  {[
                    { label: "Email Notifications", desc: "Receive weekly progress & assignment digests." },
                    { label: "AI Auto-Suggestions", desc: "Show personalized study topic recommendations." },
                    { label: "Study Reminders", desc: "Get daily reminders to maintain your learning streak." },
                    { label: "Session Alerts", desc: "Get notified 15 minutes before a booked teacher session." },
                  ].map((s) => (
                    <div key={s.label} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{s.label}</p>
                        <p className="text-xs text-muted-foreground">{s.desc}</p>
                      </div>
                      <input type="checkbox" defaultChecked className="size-4 accent-primary cursor-pointer" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── HELP & SUPPORT ─── */}
          {activeTab === "Help & Support" && (
            <div className="max-w-3xl space-y-6">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                <div className="flex items-center gap-3 pb-4 border-b border-border">
                  <HelpCircle className="size-5 text-primary" />
                  <h2 className="text-lg font-bold text-foreground">Help & Support</h2>
                </div>
                <div className="space-y-3 pt-4">
                  {[
                    {
                      q: "How does the AI Doubt Solver work?",
                      a: "The backend searches included and uploaded plain-text or Markdown notes and shows matching excerpts. Add OPENAI_API_KEY to backend/.env for generated explanations grounded in those excerpts.",
                    },
                    {
                      q: "How are AI practice quizzes generated?",
                      a: "Included quizzes are available without an AI key. With OPENAI_API_KEY configured, you can generate topic-specific quizzes; submissions are graded by the backend.",
                    },
                    {
                      q: "How do I book a teacher session?",
                      a: "Choose an open slot on the Teachers page and send a session request. In this demo, the request is stored in memory and awaits teacher confirmation.",
                    },
                    {
                      q: "How does Admin Moderation work?",
                      a: "Admins can monitor flagged documents, spam links, impersonation reports, and audit logs with instant approval or removal capabilities.",
                    },
                  ].map((item, i) => (
                    <div key={i} className="rounded-xl border border-border p-4 bg-muted/10">
                      <p className="text-sm font-semibold text-foreground">{item.q}</p>
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{item.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── DEFAULT ROLE DASHBOARDS ─── */}
          {activeTab === "Dashboard" && (
            <>
              {activeRole === "student" && <StudentDashboard onNavigate={handleNavigate} />}
              {activeRole === "admin" && <AdminDashboard onNavigate={handleNavigate} />}
            </>
          )}
          </div>
        </main>
      </div>
    </div>
  )
}
