import { useState, useEffect } from "react"
import { Users, Flag, ShieldCheck, FileText, Check, X, AlertTriangle, BarChart3, TrendingUp, Brain, Clock } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { StatCard } from "./stat-card"
import { api } from "@/lib/api"

const initialModeration = [
  { title: "Unit-3 Notes.pdf", by: "user_2481", reason: "Reported: possible copyright", severity: "high" },
  { title: "Comment on 'DP Patterns'", by: "user_9932", reason: "Reported: spam link", severity: "medium" },
  { title: "OS Cheatsheet.docx", by: "user_1120", reason: "Auto-flagged: low quality", severity: "low" },
]

const logs = [
  { actor: "Dr. Meera Iyer", action: "Uploaded content 'Graph Theory.pdf'", time: "2m ago" },
  { actor: "System", action: "Rate limit triggered for user_5521", time: "18m ago" },
  { actor: "Rohan Verma", action: "Approved teacher application", time: "1h ago" },
  { actor: "System", action: "Nightly backup completed", time: "3h ago" },
]

const severityColor = {
  high: "bg-destructive/10 text-destructive",
  medium: "bg-chart-3/15 text-chart-3",
  low: "bg-muted text-muted-foreground",
}

export function AdminDashboard({ onNavigate }) {
  const [queue, setQueue] = useState(initialModeration)
  const [stats, setStats] = useState({
    totalUsers: "3,842",
    notesIndexed: "12.4k",
    pendingReports: 3,
    uptime: "99.9%",
  })

  useEffect(() => {
    async function loadOverview() {
      try {
        const res = await api.admin.getOverview()
        if (res?.data) {
          if (res.data.moderationQueue) setQueue(res.data.moderationQueue)
          if (res.data.stats) {
            setStats({
              totalUsers: String(res.data.stats.totalUsers),
              notesIndexed: res.data.stats.notesIndexed,
              pendingReports: res.data.stats.pendingModeration,
              uptime: res.data.stats.uptime,
            })
          }
        }
      } catch {
        // Fallback to static state
      }
    }
    loadOverview()
  }, [])

  const resolveItem = async (title, id, action = "approve") => {
    if (id) {
      try {
        await api.admin.resolveModeration(id, action)
      } catch {
        // Continue
      }
    }
    setQueue((prev) => prev.filter((m) => m.title !== title))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Platform overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {queue.length} items awaiting moderation. All systems operational.
          </p>
        </div>
        <div className="flex gap-2 self-start md:self-auto">
          <Button variant="outline" className="gap-2 cursor-pointer" onClick={() => onNavigate?.("Reports")}>
            <BarChart3 className="h-4 w-4" />
            View Reports
          </Button>
          <Button variant="outline" className="gap-2 cursor-pointer" onClick={() => onNavigate?.("Audit Logs")}>
            <ShieldCheck className="h-4 w-4" />
            Export audit log
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Total users" value={stats.totalUsers} trend="+124" />
        <StatCard icon={FileText} label="Notes indexed" value={stats.notesIndexed} trend="+380" accent="accent" />
        <StatCard icon={Flag} label="Pending reports" value={String(queue.length)} trend="needs review" />
        <StatCard icon={ShieldCheck} label="Uptime" value={stats.uptime} trend="30 days" accent="accent" />
      </div>

      {/* Quick Action Navigation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { icon: Users, label: "User Management", desc: "3 pending approvals", tab: "User Management", color: "text-blue-500", bg: "bg-blue-500/10" },
          { icon: Flag, label: "Content Moderation", desc: `${queue.length} flagged items`, tab: "Content Moderation", color: "text-red-500", bg: "bg-red-500/10" },
          { icon: BarChart3, label: "Platform Reports", desc: "System & usage analytics", tab: "Reports", color: "text-indigo-500", bg: "bg-indigo-500/10" },
        ].map((card) => (
          <button
            key={card.label}
            onClick={() => onNavigate?.(card.tab)}
            className="text-left rounded-2xl border border-border bg-card p-4 hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer"
          >
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.bg}`}>
              <card.icon className={`h-5 w-5 ${card.color}`} />
            </span>
            <p className="mt-3 text-sm font-bold text-foreground">{card.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{card.desc}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-6">
            <h2 className="font-display text-lg font-semibold">Content moderation queue</h2>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{queue.length} flagged</Badge>
              <Button size="sm" variant="ghost" className="text-xs cursor-pointer" onClick={() => onNavigate?.("Content Moderation")}>
                View All
              </Button>
            </div>
          </div>
          {queue.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <ShieldCheck className="h-8 w-8 text-emerald-500/50" />
              <p className="mt-2 text-sm font-semibold text-foreground">All clear!</p>
              <p className="text-xs text-muted-foreground">No pending moderation items.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {queue.map((m) => (
                <div key={m.title} className="flex items-center gap-3 px-6 py-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${severityColor[m.severity]}`}>
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.reason} · {m.by}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="icon" variant="outline" className="h-8 w-8 cursor-pointer" onClick={() => resolveItem(m.title, m.id)}>
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button size="icon" className="h-8 w-8 bg-destructive text-primary-foreground hover:bg-destructive/90 cursor-pointer" onClick={() => resolveItem(m.title, m.id, "remove")}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold">Audit log</h2>
            </div>
            <Button size="sm" variant="ghost" className="text-xs cursor-pointer" onClick={() => onNavigate?.("Audit Logs")}>
              View All
            </Button>
          </div>
          <div className="space-y-3 px-6">
            {logs.map((l, i) => (
              <div key={i} className="flex gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <div>
                  <p className="text-sm leading-snug">
                    <span className="font-medium">{l.actor}</span> {l.action}
                  </p>
                  <p className="text-xs text-muted-foreground">{l.time}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Platform Activity Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { icon: Brain, label: "AI queries today", value: "1,204", sub: "+87 vs yesterday", color: "text-purple-500", bg: "bg-purple-500/10" },
          { icon: TrendingUp, label: "New users today", value: "24", sub: "+18 students, 6 teachers", color: "text-emerald-500", bg: "bg-emerald-500/10" },
          { icon: Clock, label: "Avg response latency", value: "180ms", sub: "RAG Engine · P95", color: "text-blue-500", bg: "bg-blue-500/10" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="flex items-center gap-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${s.bg}`}>
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold text-foreground">{s.value}</p>
                <p className="text-[11px] text-muted-foreground">{s.sub}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
