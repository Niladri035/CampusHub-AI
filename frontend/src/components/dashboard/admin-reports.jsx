import {
  ShieldCheck,
  Users,
  FileText,
  Brain,
  TrendingUp,
  Clock,
  BarChart3,
  Zap,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  Download,
  Calendar,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { StatCard } from "./stat-card"

const PLATFORM_STATS = [
  { label: "Total Users", value: "3,842", change: "+124", trend: "up" },
  { label: "AI Queries / Day", value: "1,204", change: "+87", trend: "up" },
  { label: "Documents Indexed", value: "12,480", change: "+380", trend: "up" },
  { label: "Avg Session Time", value: "24 min", change: "+3 min", trend: "up" },
  { label: "Quiz Completion Rate", value: "72%", change: "-2%", trend: "down" },
  { label: "Teacher Rating Avg", value: "4.7 ★", change: "+0.1", trend: "up" },
]

const USAGE_BY_SUBJECT = [
  { subject: "DSA", usage: 78, queries: 420 },
  { subject: "DBMS", usage: 61, queries: 310 },
  { subject: "Operating Systems", usage: 55, queries: 280 },
  { subject: "Computer Networks", usage: 48, queries: 245 },
  { subject: "Mathematics", usage: 35, queries: 180 },
]

const SYSTEM_STATUS = [
  { name: "API Server", status: "operational", uptime: "99.9%", latency: "42ms" },
  { name: "RAG Engine", status: "operational", uptime: "99.7%", latency: "180ms" },
  { name: "Vector DB", status: "operational", uptime: "99.9%", latency: "15ms" },
  { name: "Auth Service", status: "operational", uptime: "100%", latency: "8ms" },
  { name: "Email Service", status: "degraded", uptime: "96.2%", latency: "340ms" },
]

const GROWTH_DATA = [
  { month: "Aug", users: 2800, docs: 8200 },
  { month: "Sep", users: 3100, docs: 9800 },
  { month: "Oct", users: 3620, docs: 11200 },
  { month: "Nov", users: 3842, docs: 12480 },
]

function MiniBarChart({ data, field, color }) {
  const max = Math.max(...data.map((d) => d[field]))
  return (
    <div className="flex items-end gap-2 h-16">
      {data.map((d) => (
        <div key={d.month} className="flex flex-col items-center gap-1 flex-1">
          <div
            className={`w-full rounded-t-md ${color} transition-all duration-500 cursor-pointer`}
            style={{ height: `${(d[field] / max) * 100}%` }}
            title={`${d[field].toLocaleString()}`}
          />
          <span className="text-[10px] font-medium text-muted-foreground">{d.month}</span>
        </div>
      ))}
    </div>
  )
}

export function AdminReportsAnalytics() {
  const downloadText = (filename, content, type = "text/plain") => {
    const url = URL.createObjectURL(new Blob([content], { type }))
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  const exportReport = () => {
    const lines = [
      "CampusHub Platform Report",
      "November 2026",
      "",
      ...PLATFORM_STATS.map((stat) => `${stat.label}: ${stat.value} (${stat.change})`),
      "",
      "AI Usage by Subject",
      ...USAGE_BY_SUBJECT.map((subject) => `${subject.subject}: ${subject.queries} queries (${subject.usage}%)`),
    ]
    downloadText("campushub-platform-report.txt", lines.join("\n"))
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/10">
            <BarChart3 className="h-5 w-5 text-indigo-500" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Platform Reports & Analytics
            </h1>
            <p className="text-sm text-muted-foreground">
              Comprehensive insights into platform usage and performance
            </p>
          </div>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <Button variant="outline" className="gap-2" onClick={exportReport}>
            <Calendar className="h-4 w-4" />
            November 2026
          </Button>
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Total Users" value="3,842" trend="+124 this month" />
        <StatCard icon={FileText} label="Docs Indexed" value="12.4k" trend="+380" accent="accent" />
        <StatCard icon={Brain} label="AI Queries/Day" value="1,204" trend="+87 today" />
        <StatCard icon={TrendingUp} label="Platform Uptime" value="99.9%" trend="30 days" accent="accent" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* User Growth */}
        <Card>
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold">User Growth</h2>
            </div>
            <Badge variant="secondary">+37% from Aug</Badge>
          </div>
          <div className="px-6 pb-4">
            <MiniBarChart data={GROWTH_DATA} field="users" color="bg-primary/70 hover:bg-primary" />
            <div className="mt-3 grid grid-cols-2 gap-3">
              {GROWTH_DATA.map((d) => (
                <div key={d.month} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{d.month}</span>
                  <span className="text-xs font-bold text-foreground">{d.users.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Document Growth */}
        <Card>
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-500" />
              <h2 className="font-display text-lg font-semibold">Knowledge Base Growth</h2>
            </div>
            <Badge variant="secondary">+52% from Aug</Badge>
          </div>
          <div className="px-6 pb-4">
            <MiniBarChart data={GROWTH_DATA} field="docs" color="bg-emerald-500/70 hover:bg-emerald-500" />
            <div className="mt-3 grid grid-cols-2 gap-3">
              {GROWTH_DATA.map((d) => (
                <div key={d.month} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{d.month}</span>
                  <span className="text-xs font-bold text-foreground">{d.docs.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Usage by Subject */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-purple-500" />
              <h2 className="font-display text-lg font-semibold">AI Usage by Subject</h2>
            </div>
            <span className="text-xs text-muted-foreground">Last 30 days</span>
          </div>
          <div className="space-y-4 px-6 pb-4">
            {USAGE_BY_SUBJECT.map((s) => (
              <div key={s.subject}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">{s.subject}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">{s.queries} queries</span>
                    <span className="font-bold text-foreground">{s.usage}%</span>
                  </div>
                </div>
                <Progress value={s.usage} className="h-2" />
              </div>
            ))}
          </div>
        </Card>

        {/* Platform Stats */}
        <Card>
          <div className="flex items-center gap-2 px-6">
            <Zap className="h-4 w-4 text-amber-500" />
            <h2 className="font-display text-lg font-semibold">Key Metrics</h2>
          </div>
          <div className="divide-y divide-border">
            {PLATFORM_STATS.map((s) => (
              <div key={s.label} className="flex items-center justify-between px-6 py-3">
                <span className="text-xs text-muted-foreground">{s.label}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground">{s.value}</span>
                  <span className={`text-[11px] font-semibold ${s.trend === "up" ? "text-emerald-500" : "text-red-500"}`}>
                    {s.change}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* System Status */}
      <Card>
        <div className="flex items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <h2 className="font-display text-lg font-semibold">System Status</h2>
          </div>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            4/5 Systems Operational
          </span>
        </div>
        <div className="divide-y divide-border">
          {SYSTEM_STATUS.map((sys) => (
            <div key={sys.name} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
              <div className="flex items-center gap-3">
                {sys.status === "operational" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-semibold text-foreground">{sys.name}</p>
                  <p className={`text-[11px] font-semibold capitalize ${
                    sys.status === "operational" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                  }`}>
                    {sys.status}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6 text-xs text-muted-foreground">
                <span>
                  Uptime: <strong className="text-foreground">{sys.uptime}</strong>
                </span>
                <span>
                  Latency: <strong className="text-foreground">{sys.latency}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

