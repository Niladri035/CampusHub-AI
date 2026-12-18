import { useState, useEffect } from "react"
import {
  Flag,
  AlertTriangle,
  Check,
  Search,
  Filter,
  Eye,
  FileText,
  MessageSquare,
  ShieldCheck,
  ChevronDown,
  Trash2,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api"

const SEVERITY_FILTERS = ["All", "High", "Medium", "Low"]

const INITIAL_QUEUE = [
  {
    id: 1,
    title: "Unit-3 Notes.pdf",
    type: "document",
    by: "user_2481",
    reportedBy: "Dr. Meera Iyer",
    reason: "Possible copyright infringement",
    details: "Contains copyrighted textbook excerpts without attribution.",
    severity: "high",
    reportedAt: "15 min ago",
    status: "pending",
  },
  {
    id: 2,
    title: "Comment on 'DP Patterns'",
    type: "comment",
    by: "user_9932",
    reportedBy: "Priya Nair",
    reason: "Spam link detected",
    details: "Comment contains external phishing link disguised as study material.",
    severity: "high",
    reportedAt: "32 min ago",
    status: "pending",
  },
  {
    id: 3,
    title: "OS Cheatsheet.docx",
    type: "document",
    by: "user_1120",
    reportedBy: "AI Content Filter",
    reason: "Auto-flagged: low quality content",
    details: "Document appears to be AI-generated without factual verification.",
    severity: "medium",
    reportedAt: "2 hours ago",
    status: "pending",
  },
  {
    id: 4,
    title: "Study Group: exam-answers-leaked",
    type: "study_group",
    by: "user_4421",
    reportedBy: "Multiple users (3)",
    reason: "Sharing unauthorized exam content",
    details: "Group description explicitly mentions sharing leaked question papers.",
    severity: "high",
    reportedAt: "3 hours ago",
    status: "pending",
  },
  {
    id: 5,
    title: "Profile: fake_professor_01",
    type: "profile",
    by: "user_8821",
    reportedBy: "Prof. R. Sharma",
    reason: "Impersonating faculty",
    details: "Profile is impersonating a faculty member with a fake academic title.",
    severity: "medium",
    reportedAt: "5 hours ago",
    status: "pending",
  },
  {
    id: 6,
    title: "DBMS Notes — Old Edition",
    type: "document",
    by: "user_3344",
    reportedBy: "AI Content Filter",
    reason: "Duplicate content detected",
    details: "95% similarity with an already indexed document in the knowledge base.",
    severity: "low",
    reportedAt: "Yesterday",
    status: "pending",
  },
]

const INITIAL_RESOLVED = [
  {
    id: 7,
    title: "VLSI Lecture Video.mp4",
    type: "document",
    reason: "Unauthorized recording",
    severity: "high",
    resolvedAt: "Yesterday",
    resolution: "removed",
  },
  {
    id: 8,
    title: "Comment with offensive language",
    type: "comment",
    reason: "Inappropriate content",
    severity: "medium",
    resolvedAt: "2 days ago",
    resolution: "approved",
  },
]

const severityColors = {
  high: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900",
  medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900",
  low: "bg-muted text-muted-foreground border-border",
}

const severityBadge = {
  high: "bg-red-500/10 text-red-600 dark:text-red-400",
  medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  low: "bg-muted text-muted-foreground",
}

const typeIcons = {
  document: FileText,
  comment: MessageSquare,
  study_group: MessageSquare,
  profile: Flag,
}

export function AdminContentModeration() {
  const [items, setItems] = useState(INITIAL_QUEUE)
  const [resolvedList, setResolvedList] = useState(INITIAL_RESOLVED)
  const [search, setSearch] = useState("")
  const [severityFilter, setSeverityFilter] = useState("All")
  const [expandedId, setExpandedId] = useState(null)
  const [activeTab, setActiveTab] = useState("pending")
  const [previewItem, setPreviewItem] = useState(null)

  useEffect(() => {
    async function loadQueue() {
      try {
        const res = await api.admin.getModeration()
        if (res?.data && Array.isArray(res.data)) {
          setItems(res.data)
        }
      } catch {
        // Fallback
      }
    }
    loadQueue()
  }, [])

  const resolve = async (id, action) => {
    const item = items.find((i) => i.id === id)
    setItems((prev) => prev.filter((i) => i.id !== id))
    if (item) {
      setResolvedList((prev) => [
        {
          id: item.id,
          title: item.title,
          type: item.type,
          reason: item.reason,
          severity: item.severity,
          resolvedAt: "Just now",
          resolution: action === "approve" ? "approved" : "removed",
        },
        ...prev,
      ])
    }
    try {
      await api.admin.resolveModeration(id, action)
    } catch {
      // Continue
    }
  }

  const autoModerateLow = () => {
    const lows = items.filter((i) => i.severity === "low")
    lows.forEach((l) => resolve(l.id, "approve"))
  }

  const filtered = items.filter((item) => {
    const matchSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.reason.toLowerCase().includes(search.toLowerCase())
    const matchSeverity = severityFilter === "All" || item.severity === severityFilter.toLowerCase()
    return matchSearch && matchSeverity
  })

  const highCount = items.filter((i) => i.severity === "high").length

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-red-500/10">
            <Flag className="h-5 w-5 text-red-500" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Content Moderation
            </h1>
            <p className="text-sm text-muted-foreground">
              {items.length} items awaiting review · {highCount} high severity
            </p>
          </div>
        </div>
        <Button variant="outline" className="gap-2 self-start sm:self-auto cursor-pointer" onClick={autoModerateLow}>
          <ShieldCheck className="h-4 w-4" />
          Auto-Moderate All Low
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Total Flagged", value: items.length, icon: Flag, color: "text-red-500", bg: "bg-red-500/10" },
          { label: "High Severity", value: items.filter((i) => i.severity === "high").length, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-600/10" },
          { label: "Medium", value: items.filter((i) => i.severity === "medium").length, icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/10" },
          { label: "Resolved", value: resolvedList.length, icon: ShieldCheck, color: "text-emerald-500", bg: "bg-emerald-500/10" },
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

      {/* Tabs */}
      <div className="flex gap-1 rounded-2xl bg-secondary p-1 w-fit">
        {[
          { id: "pending", label: `Pending (${items.length})` },
          { id: "resolved", label: `Resolved (${resolvedList.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`rounded-xl px-5 py-2 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === t.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "pending" ? (
        <>
          {/* Search + Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search flagged content…"
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <div className="flex flex-wrap gap-2 items-center">
                <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  <Filter className="h-3.5 w-3.5" /> Severity:
                </span>
                {SEVERITY_FILTERS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSeverityFilter(s)}
                    className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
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

          {/* Queue Items */}
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <Card className="flex flex-col items-center justify-center p-12 text-center">
                <ShieldCheck className="h-10 w-10 text-emerald-500/50" />
                <p className="mt-3 font-semibold text-foreground">All clear!</p>
                <p className="mt-1 text-xs text-muted-foreground">No items match your filter.</p>
              </Card>
            ) : (
              filtered.map((item) => {
                const TypeIcon = typeIcons[item.type] || Flag
                const isExpanded = expandedId === item.id

                return (
                  <Card
                    key={item.id}
                    className={`transition-all border ${severityColors[item.severity]}`}
                  >
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${severityBadge[item.severity]} bg-opacity-10`}>
                          <AlertTriangle className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${severityBadge[item.severity]}`}>
                                  {item.severity}
                                </span>
                                <span className="text-[11px] text-muted-foreground capitalize">{item.type.replace("_", " ")}</span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                by {item.by} · Reported by {item.reportedBy} · {item.reportedAt}
                              </p>
                            </div>
                            <button
                              onClick={() => setExpandedId(isExpanded ? null : item.id)}
                              className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer p-1"
                            >
                              <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                            </button>
                          </div>

                          <p className="mt-1 text-xs font-semibold text-foreground">
                            Reason: <span className="font-normal text-muted-foreground">{item.reason}</span>
                          </p>

                          {isExpanded && (
                            <div className="mt-3 rounded-xl border border-border bg-muted/20 p-3">
                              <p className="text-xs font-semibold text-muted-foreground mb-1">Details</p>
                              <p className="text-sm text-foreground leading-relaxed">{item.details}</p>
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1.5 text-xs cursor-pointer"
                              onClick={() => setPreviewItem(item)}
                            >
                              <Eye className="h-3.5 w-3.5" /> Preview
                            </Button>
                            <div className="ml-auto flex gap-2">
                              <Button
                                size="sm"
                                className="h-7 gap-1.5 text-xs bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer"
                                onClick={() => resolve(item.id, "approve")}
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                className="h-7 gap-1.5 text-xs bg-destructive hover:bg-destructive/90 text-white cursor-pointer"
                                onClick={() => resolve(item.id, "remove")}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Remove
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                )
              })
            )}
            {previewItem && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <Card className="w-full max-w-lg p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div><h2 className="text-lg font-bold">{previewItem.title}</h2><p className="mt-1 text-sm text-muted-foreground">{previewItem.reason}</p></div>
                    <Badge variant="secondary" className="capitalize">{previewItem.severity}</Badge>
                  </div>
                  <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4"><p className="text-xs font-semibold uppercase text-muted-foreground">Reported content preview</p><p className="mt-2 text-sm leading-relaxed text-foreground">{previewItem.details || "No additional preview content is available."}</p></div>
                  <div className="mt-5 flex gap-2"><Button variant="outline" className="flex-1" onClick={() => setPreviewItem(null)}>Close</Button><Button className="flex-1" onClick={() => { resolve(previewItem.id, "approve"); setPreviewItem(null) }}>Approve item</Button></div>
                </Card>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Resolved Tab */
        <div className="space-y-3">
          {resolvedList.map((item) => (
            <Card key={item.id} className="opacity-80">
              <div className="flex items-center gap-4 p-4">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  item.resolution === "removed" ? "bg-red-500/10" : "bg-emerald-500/10"
                }`}>
                  {item.resolution === "removed" ? (
                    <Trash2 className="h-5 w-5 text-red-500" />
                  ) : (
                    <Check className="h-5 w-5 text-emerald-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.reason} · Resolved {item.resolvedAt}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className={`capitalize shrink-0 ${
                    item.resolution === "removed"
                      ? "text-red-600 bg-red-500/10"
                      : "text-emerald-600 bg-emerald-500/10"
                  }`}
                >
                  {item.resolution}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
