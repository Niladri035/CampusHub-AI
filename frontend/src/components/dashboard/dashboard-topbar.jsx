import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Bell, LogOut, Menu, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { roleMeta } from "@/lib/dashboard-data"
import { useAuth } from "@/lib/auth"

export function DashboardTopbar({
  role,
  onNavigate,
  activeTab,
  sidebarOpen = true,
  onToggleSidebar,
  onToggleMobileSidebar,
  onSearch,
}) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [searchValue, setSearchValue] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)

  const activeRole = user?.role || role || "student"
  const roleLabel = activeRole.charAt(0).toUpperCase() + activeRole.slice(1)
  const meta = {
    label: roleLabel,
    name: user?.name || roleMeta[activeRole]?.name || `${roleLabel} User`,
    detail: user?.department || roleMeta[activeRole]?.detail || roleLabel,
    initials: user?.initials || roleMeta[activeRole]?.initials || "U",
  }

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    await logout()
    navigate("/login", { replace: true })
  }

  return (
    <header className="flex h-16 w-full items-center justify-between gap-3 border-b border-primary/10 bg-card/80 px-4 shadow-sm shadow-primary/5 backdrop-blur-xl md:px-6">
      {/* Sidebar Toggle Button (Desktop & Mobile) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-xl border border-border bg-muted/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary lg:flex"
          aria-label="Toggle Sidebar"
          title={sidebarOpen ? "Close Sidebar" : "Open Sidebar"}
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-xl border border-border bg-muted/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary lg:hidden"
          aria-label="Open Mobile Sidebar Menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <form
        className="relative hidden max-w-md flex-1 md:block"
        onSubmit={(event) => {
          event.preventDefault()
          if (searchValue.trim()) onSearch?.(searchValue.trim())
        }}
      >
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchValue}
          onChange={(event) => setSearchValue(event.target.value)}
          placeholder="Search course notes and resources"
          className="h-10 bg-background pl-9"
          aria-label="Search course notes"
        />
      </form>

      <div className="ml-auto flex items-center gap-2.5">
        <div
          className="hidden items-center gap-2 rounded-2xl border border-accent/30 bg-accent/10 px-3.5 py-2 text-xs font-semibold text-accent-foreground sm:flex"
          aria-label={`${meta.label} portal`}
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15" />
          {meta.label}
        </div>

        <button
          type="button"
          onClick={() => onNavigate?.("Notifications")}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-border bg-muted/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
          aria-label="Open notifications"
        >
          <Bell className="h-5 w-5" />
        </button>

        {/* User Profile Pill */}
        <button
          type="button"
          onClick={() => onNavigate?.("Profile")}
          className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/80 py-1 pl-1 pr-3 text-left transition-colors hover:bg-secondary/60 dark:border-slate-800 dark:bg-slate-900/60"
          title="View profile"
        >
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">{meta.initials}</AvatarFallback>
          </Avatar>
          <div className="hidden text-left sm:block">
            <p className="text-xs font-bold leading-tight text-slate-900 dark:text-slate-100">{meta.name}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-slate-500 dark:text-slate-400">{meta.detail}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-muted/70 px-3 text-xs font-semibold text-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">{loggingOut ? "Logging out..." : "Logout"}</span>
        </button>
      </div>
    </header>
  )
}
