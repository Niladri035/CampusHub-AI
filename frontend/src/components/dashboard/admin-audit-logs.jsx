import { useState } from "react"
import {
  ShieldCheck,
  Search,
  Filter,
  User,
  Bot,
  AlertTriangle,
  CheckCircle2,
  Download,
  Clock,
  ChevronDown,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const CATEGORIES = ["All", "Authentication", "Content", "System", "AI Engine", "Moderation"]

const AUDIT_LOGS = [
  {
    id: 1,
    actor: "Dr. Meera Iyer",
    actorType: "teacher",
    action: "Uploaded content",
    resource: "Graph Theory.pdf",
    category: "Content",
    time: "2 min ago",
    ip: "192.168.1.42",
    severity: "info",
  },
  {
    id: 2,
    actor: "System",
    actorType: "system",
    action: "Rate limit triggered",
    resource: "user_5521",
    category: "AI Engine",
    time: "18 min ago",
    ip: "—",
    severity: "warning",
  },
  {
    id: 3,
    actor: "Rohan Verma",
    actorType: "admin",
    action: "Approved teacher application",
    resource: "Prof. A. Kumar",
    category: "Authentication",
    time: "1 hr ago",
    ip: "10.0.0.1",
    severity: "info",
  },
  {
    id: 4,
    actor: "System",
    actorType: "system",
    action: "Nightly backup completed",
    resource: "All databases",
    category: "System",
    time: "3 hrs ago",
    ip: "—",
    severity: "success",
  },
  {
    id: 5,
    actor: "AI Content Filter",
    actorType: "system",
    action: "Auto-flagged document",
    resource: "OS Cheatsheet.docx",
    category: "Moderation",
    time: "5 hrs ago",
    ip: "—",
    severity: "warning",
  },
  {
    id: 6,
    actor: "Rohan Verma",
    actorType: "admin",
    action: "Suspended user account",
    resource: "user_8821 (impersonation)",
    category: "Moderation",
    time: "6 hrs ago",
    ip: "10.0.0.1",
    severity: "warning",
  },
  {
    id: 7,
    actor: "System",
    actorType: "system",
    action: "Failed login attempt (3x)",
    resource: "user_unknown",
    category: "Authentication",
    time: "7 hrs ago",
    ip: "203.0.113.42",
    severity: "error",
  },
  {
    id: 8,
    actor: "Aarav Sharma",
    actorType: "student",
    action: "Completed AI quiz",
    resource: "Graph Algorithms BFS/DFS",
    category: "AI Engine",
    time: "8 hrs ago",
    ip: "192.168.1.75",
    severity: "info",
  },
  {
    id: 9,
    actor: "System",
    actorType: "system",
    action: "Vector re-index triggered",
    resource: "Knowledge Base (12,480 docs)",
    category: "AI Engine",
    time: "12 hrs ago",
    ip: "—",
    severity: "info",
  },
  {
    id: 10,
    actor: "Priya Nair",
    actorType: "student",
    action: "Created study group",
    resource: "cse-algo-prep-2026",
    category: "Content",
    time: "Yesterday",
    ip: "192.168.1.88",
    severity: "info",
  },
]

const severityConfig = {
  info: { color: "text-blue-500", bg: "bg-blue-500/10", label: "Info" },
  success: { color: "text-emerald-500", bg: "bg-emerald-500/10", label: "Success" },
  warning: { color: "text-amber-500", bg: "bg-amber-500/10", label: "Warning" },
  error: { color: "text-red-500", bg: "bg-red-500/10", label: "Error" },
}

const actorIcons = {
  admin: ShieldCheck,
  teacher: User,
  student: User,
  system: Bot,
}

export function AdminAuditLogs() {
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("All")
  const [severityFilter, setSeverityFilter] = useState("All")
  const [expanded, setExpanded] = useState(null)

  const exportLogs = () => {
    const header = ["Actor", "Action", "Resource", "Category", "Severity", "Time", "IP"]
    const rows = filtered.map((log) => [log.actor, log.action, log.resource, log.category, log.severity, log.time, log.ip])
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value || "").replace(/"/g, '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = "campushub-audit-logs.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const filtered = AUDIT_LOGS.filter((log) => {
    const matchSearch =
      log.actor.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      log.resource.toLowerCase().includes(search.toLowerCase())
    const matchCat = category === "All" || log.category === category
    const matchSev = severityFilter === "All" || log.severity === severityFilter.toLowerCase()
    return matchSearch && matchCat && matchSev
  })

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Audit Logs
            </h1>
            <p className="text-sm text-muted-foreground">
              Complete immutable record of all platform activity
            </p>
          </div>
        </div>
        <Button variant="outline" className="gap-2 self-start sm:self-auto" onClick={exportLogs}>
          <Download className="h-4 w-4" />
          Export Logs
        </Button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Total Events", value: AUDIT_LOGS.length, icon: ShieldCheck, color: "text-primary", bg: "bg-primary/10" },
          { label: "Warnings", value: AUDIT_LOGS.filter((l) => l.severity === "warning").length, icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/10" },
          { label: "Errors", value: AUDIT_LOGS.filter((l) => l.severity === "error").length, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500/10" },
          { label: "Admin Actions", value: AUDIT_LOGS.filter((l) => l.actorType === "admin").length, icon: ShieldCheck, color: "text-indigo-500", bg: "bg-indigo-500/10" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="flex items-center gap-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${s.bg}`}>
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold text-foreground">{s.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs by actor, action, or resource…"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Filter className="h-3.5 w-3.5" /> Category:
            </span>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  category === c
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-muted-foreground hover:bg-muted"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-semibold text-muted-foreground">Severity:</span>
            {["All", "info", "success", "warning", "error"].map((s) => (
              <button
                key={s}
                onClick={() => setSeverityFilter(s)}
                className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer capitalize ${
                  severityFilter === s
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-muted-foreground hover:bg-muted"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <Card>
        <div className="divide-y divide-border">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <ShieldCheck className="h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 font-semibold text-foreground">No logs found</p>
              <p className="mt-1 text-xs text-muted-foreground">Adjust your filters to see audit logs.</p>
            </div>
          ) : (
            filtered.map((log) => {
              const ActorIcon = actorIcons[log.actorType] || User
              const sev = severityConfig[log.severity]
              const isExpanded = expanded === log.id

              return (
                <div
                  key={log.id}
                  className="px-6 py-3.5 hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => setExpanded(isExpanded ? null : log.id)}
                >
                  <div className="flex items-center gap-3">
                    {/* Severity Indicator */}
                    <span className={`h-2 w-2 rounded-full shrink-0 ${sev.color.replace("text-", "bg-")}`} />

                    {/* Actor Icon */}
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${sev.bg}`}>
                      <ActorIcon className={`h-4 w-4 ${sev.color}`} />
                    </span>

                    {/* Log Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{log.actor}</span>
                        <span className="text-sm text-muted-foreground">{log.action}</span>
                        <span className="text-sm font-medium text-primary truncate">"{log.resource}"</span>
                      </div>
                      {isExpanded && (
                        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                          <span>Category: <strong className="text-foreground">{log.category}</strong></span>
                          <span>Actor Type: <strong className="text-foreground capitalize">{log.actorType}</strong></span>
                          <span>IP: <strong className="text-foreground font-mono">{log.ip}</strong></span>
                          <span className={`font-semibold capitalize ${sev.color}`}>{sev.label}</span>
                        </div>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge variant="outline" className="hidden sm:flex text-[10px]">
                        {log.category}
                      </Badge>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                        <Clock className="h-3 w-3" /> {log.time}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                      />
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </Card>
    </div>
  )
}

