import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  MessageSquareText,
  MoreHorizontal,
  Search,
  Send,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Video,
  X,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { StatCard } from "./stat-card"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/auth"

const initialRequests = [
  { id: 1, name: "Aarav Sharma", initials: "AS", topic: "Dynamic Programming doubt", when: "Today · 4:00 PM", status: "Pending" },
  { id: 2, name: "Priya Nair", initials: "PN", topic: "DBMS normalization review", when: "Tomorrow · 11:00 AM", status: "Pending" },
  { id: 3, name: "Karan Gupta", initials: "KG", topic: "OS scheduling walkthrough", when: "Wed · 2:30 PM", status: "Pending" },
  { id: 4, name: "Sneha Rao", initials: "SR", topic: "Graph algorithms help", when: "Thu · 5:00 PM", status: "Pending" },
]

const students = [
  { name: "Aarav Sharma", initials: "AS", program: "B.Tech CSE · Semester 5", focus: "Dynamic Programming", progress: 82, sessions: 8, lastActive: "Today" },
  { name: "Priya Nair", initials: "PN", program: "B.Tech CSE · Semester 4", focus: "Database Systems", progress: 67, sessions: 5, lastActive: "Yesterday" },
  { name: "Karan Gupta", initials: "KG", program: "B.Tech IT · Semester 6", focus: "Operating Systems", progress: 74, sessions: 4, lastActive: "Yesterday" },
  { name: "Sneha Rao", initials: "SR", program: "B.Tech CSE · Semester 3", focus: "Graph Algorithms", progress: 91, sessions: 7, lastActive: "Mon" },
]

const initialReviews = [
  { id: 1, name: "Aarav Sharma", initials: "AS", rating: 5, date: "2 days ago", text: "Explained recursion trees so clearly. Finally clicked!" },
  { id: 2, name: "Priya Nair", initials: "PN", rating: 5, date: "5 days ago", text: "Super patient and gave great practice problems." },
  { id: 3, name: "Karan Gupta", initials: "KG", rating: 4, date: "1 week ago", text: "Helpful session, would book again." },
]

const recommendations = [
  { id: 1, name: "Ritika Shah", initials: "RS", topic: "Graph traversal", detail: "Asked 3 related questions this week", match: "Strong match" },
  { id: 2, name: "Dev Patel", initials: "DP", topic: "Database normalization", detail: "Practicing for an upcoming assessment", match: "Good match" },
  { id: 3, name: "Ananya Bose", initials: "AB", topic: "Dynamic programming", detail: "Needs a guided problem-solving session", match: "Strong match" },
]

const initialNotifications = [
  { id: 1, title: "New session request", detail: "Aarav Sharma · Dynamic Programming", time: "12 min ago", unread: true },
  { id: 2, title: "New student review", detail: "Priya Nair left a 5-star review", time: "Yesterday", unread: true },
  { id: 3, title: "Weekly teaching insight", detail: "Your students improved 12% this week", time: "Monday", unread: false },
]

const weeklySessions = [5, 8, 6, 11, 9, 14, 12]
const monthlySessions = [7, 10, 8, 13, 11, 16, 14, 18, 15, 20, 17, 23]
const yearlySessions = [8, 11, 10, 14, 16, 13, 18, 20, 17, 22, 24, 28]

const headingByTab = {
  Dashboard: ["Welcome back, Dr. Iyer", "Here’s what’s happening with your teaching community today."],
  "My Content": ["My content", "Create and organize the resources you share with students."],
  "Session Requests": ["Session requests", "Review student requests and manage your upcoming sessions."],
  Students: ["Your students", "Keep track of learners you’ve supported and what they’re working on."],
  Recommendations: ["Student recommendations", "AI-matched learners who may benefit from your expertise."],
  Reviews: ["Student reviews", "Read feedback from your sessions and share a response."],
  Analytics: ["Teaching analytics", "A clear view of your sessions, reach, and student outcomes."],
  Notifications: ["Notifications", "Stay on top of requests, feedback, and teaching insights."],
}

function useTeacherSessionState(key, initialValue) {
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return initialValue
    const saved = window.sessionStorage.getItem(key)
    return saved ? JSON.parse(saved) : initialValue
  })

  useEffect(() => {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  }, [key, value])

  return [value, setValue]
}

function TeacherHeading({ title, description, children }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">Teacher workspace</p>
        <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}

function PersonAvatar({ initials, className = "" }) {
  return (
    <Avatar className={`size-10 shrink-0 ${className}`}>
      <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">{initials}</AvatarFallback>
    </Avatar>
  )
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
      <Icon className="mx-auto size-8 text-muted-foreground/50" />
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  )
}

function normalizeTeacherRequest(req) {
  return {
    id: req.id,
    name: req.studentName || req.name || "Student",
    initials: req.studentInitials || req.initials || "ST",
    topic: req.topic || "Course doubt clearing",
    when: req.slot || req.when || "Open slot",
    status: req.status || "Pending",
    roomCode: req.roomCode || null,
  }
}

function getEventsWsUrl(token) {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "")
  const wsBase = apiBase.replace(/^http/i, "ws")
  return `${wsBase}/ws/events?token=${encodeURIComponent(token)}`
}

function DashboardHome({ requests, onNavigate, onUpdateRequest, onStartLive }) {
  const pendingCount = requests.filter((request) => request.status === "Pending").length
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/20 p-5 sm:p-7">
        <div className="absolute -right-10 -top-20 size-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <Badge className="mb-3 border-0 bg-accent/20 text-accent-foreground">Your classroom, at a glance</Badge>
            <h2 className="font-display text-xl font-bold sm:text-2xl">Make every session count.</h2>
            <p className="mt-1 text-sm text-muted-foreground">You have {pendingCount} requests to review and 12 new student questions this week.</p>
          </div>
          <Button onClick={() => onNavigate("My Content")} className="gap-2 self-start md:self-auto">
            <FileText className="size-4" /> Add learning material
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={Star} label="Average rating" value="4.9" trend="128 reviews" accent="accent" />
        <StatCard icon={Users} label="Students helped" value="214" trend="+18 this month" />
        <StatCard icon={CalendarClock} label="Sessions" value="47" trend={`${pendingCount} pending`} />
        <StatCard icon={Sparkles} label="AI referrals" value="63" trend="+9 this week" accent="accent" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card className="gap-0">
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <div><h2 className="font-display text-lg font-semibold">Requests to review</h2><p className="text-xs text-muted-foreground">Choose what works for your schedule.</p></div>
            <Button size="sm" variant="outline" onClick={() => onNavigate("Session Requests")}>View all <ArrowRight className="ml-1 size-3.5" /></Button>
          </div>
          <div className="mt-4 divide-y divide-border">
            {requests.filter((request) => request.status === "Pending").slice(0, 3).map((request) => (
              <RequestRow key={request.id} request={request} onUpdate={onUpdateRequest} onStartLive={onStartLive} compact />
            ))}
            {!pendingCount && <div className="px-5 pb-5"><EmptyState icon={CheckCircle2} title="All caught up" description="There are no pending session requests right now." /></div>}
          </div>
        </Card>
        <Card className="gap-0 p-5">
          <div className="flex items-center justify-between">
            <div><h2 className="font-display text-lg font-semibold">Teaching activity</h2><p className="text-xs text-muted-foreground">Sessions completed this week</p></div>
            <TrendingUp className="size-5 text-accent" />
          </div>
          <div className="mt-5 flex h-32 items-end gap-2" aria-label="Weekly sessions chart">
            {weeklySessions.map((value, index) => (
              <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <div className="w-full rounded-t-md bg-primary/75 transition-all hover:bg-primary" style={{ height: `${(value / 14) * 82}%` }} title={`${value} sessions`} />
                <span className="text-[10px] text-muted-foreground">{["M", "T", "W", "T", "F", "S", "S"][index]}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2.5 text-xs">
            <span className="text-muted-foreground">Student satisfaction</span><strong className="text-foreground">96% <span className="font-normal text-accent">↑ 4%</span></strong>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Users, title: "Meet your students", detail: "See recent learners and their focus areas.", tab: "Students" },
          { icon: Sparkles, title: "Find your next match", detail: "Review AI-suggested students who need help.", tab: "Recommendations" },
          { icon: Star, title: "Read your feedback", detail: "Respond to the latest student reviews.", tab: "Reviews" },
        ].map((item) => {
          const Icon = item.icon
          return <button type="button" key={item.tab} onClick={() => onNavigate(item.tab)} className="group rounded-2xl border border-border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><span className="mt-3 block font-semibold">{item.title}</span><span className="mt-1 block text-xs text-muted-foreground">{item.detail}</span><span className="mt-3 flex items-center gap-1 text-xs font-semibold text-primary">Open <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" /></span></button>
        })}
      </div>
    </div>
  )
}

function RequestRow({ request, onUpdate, onStartLive, compact = false }) {
  const statusStyles = {
    Accepted: "bg-accent/20 text-accent-foreground",
    Declined: "bg-muted text-muted-foreground",
    Pending: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  }
  return (
    <div className={`flex flex-wrap items-center gap-3 px-5 ${compact ? "py-3" : "py-4"}`}>
      <PersonAvatar initials={request.initials} />
      <div className="min-w-[140px] flex-1">
        <p className="text-sm font-semibold">{request.name}</p>
        <p className="text-xs text-muted-foreground">{request.topic}</p>
      </div>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 className="size-3.5" />{request.when}</span>
      {request.status === "Pending" ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="gap-1" onClick={() => onUpdate(request.id, "Accepted")}><Check className="size-3.5" />Accept</Button>
          {onStartLive && (
            <Button size="sm" variant="secondary" className="gap-1" onClick={() => onStartLive(request.id)}>
              <Video className="size-3.5" /> Start Live
            </Button>
          )}
          <Button size="sm" variant="outline" aria-label={`Decline request from ${request.name}`} onClick={() => onUpdate(request.id, "Declined")}><X className="size-3.5" /></Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Badge className={`border-0 ${statusStyles[request.status]}`}>{request.status}</Badge>
          {request.status === "Accepted" && onStartLive && (
            <Button size="sm" variant="outline" className="gap-1" onClick={() => onStartLive(request.id, request.roomCode)}>
              <Video className="size-3.5" />
              {request.roomCode ? `Join ${request.roomCode}` : "Start Live Call"}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function SessionRequests({ requests, onUpdate, onStartLive }) {
  const [filter, setFilter] = useState("All")
  const visible = filter === "All" ? requests : requests.filter((request) => request.status === filter)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" aria-label="Filter requests">
        {["All", "Pending", "Accepted", "Declined"].map((item) => <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)}>{item}{item === "Pending" ? ` (${requests.filter((request) => request.status === item).length})` : ""}</Button>)}
      </div>
      <Card className="gap-0">
        {visible.map((request) => <div key={request.id} className="border-b border-border last:border-0"><RequestRow request={request} onUpdate={onUpdate} onStartLive={onStartLive} /></div>)}
        {!visible.length && <div className="p-5"><EmptyState icon={CalendarClock} title="No requests here" description={`There are no ${filter.toLowerCase()} requests at the moment.`} /></div>}
      </Card>
      <p className="text-xs text-muted-foreground">Live student requests arrive here automatically in real time.</p>
    </div>
  )
}

function ContentManager({ content, setContent }) {
  const [search, setSearch] = useState("")
  const [message, setMessage] = useState("")
  const visible = content.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))

  const addFiles = (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setContent((current) => [...files.map((file, index) => ({
      id: `${Date.now()}-${index}`,
      name: file.name,
      size: file.size,
      type: file.name.split(".").pop()?.toUpperCase() || "FILE",
      shared: false,
    })), ...current])
    setMessage(`${files.length} file${files.length === 1 ? "" : "s"} added to this demo session.`)
    event.target.value = ""
  }

  const formatSize = (size) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`

  return (
    <div className="space-y-5">
      <Card className="gap-0 border-dashed border-primary/30 bg-primary/[0.03] p-5 sm:p-7">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div><span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><BookOpen className="size-5" /></span><h2 className="mt-3 text-lg font-semibold">Share a resource with your students</h2><p className="mt-1 text-sm text-muted-foreground">Add notes, slides, or reference material to your teaching library.</p></div>
          <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus-within:ring-2 focus-within:ring-ring">
            <FileText className="size-4" /> Choose files
            <input type="file" className="sr-only" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md" onChange={addFiles} aria-label="Choose teaching materials" />
          </label>
        </div>
      </Card>
      {message && <p role="status" className="text-sm text-accent-foreground">{message}</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your content" className="pl-9" /></div>
        <Badge variant="secondary" className="h-10 self-start px-3">{content.length} resources</Badge>
      </div>
      <Card className="gap-0">
        {visible.map((item) => <div key={item.id} className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0 sm:px-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileText className="size-5" /></span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{item.type} · {formatSize(item.size)}</p></div>
          <Badge className={`border-0 ${item.shared ? "bg-accent/20 text-accent-foreground" : "bg-secondary text-secondary-foreground"}`}>{item.shared ? "Shared" : "Private"}</Badge>
          <Button size="sm" variant="outline" onClick={() => setContent((current) => current.map((file) => file.id === item.id ? { ...file, shared: !file.shared } : file))}>{item.shared ? "Unshare" : "Share"}</Button>
          <Button size="icon" variant="ghost" aria-label={`Remove ${item.name}`} onClick={() => setContent((current) => current.filter((file) => file.id !== item.id))}><X className="size-4" /></Button>
        </div>)}
        {!visible.length && <div className="p-5"><EmptyState icon={FileText} title={content.length ? "No matching resources" : "Your library is ready"} description={content.length ? "Try another search term." : "Choose a file above to add your first teaching resource."} /></div>}
      </Card>
      <p className="text-xs text-muted-foreground">Files are listed in this browser session only; uploads are not sent to a server.</p>
    </div>
  )
}

function StudentsView() {
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState("")
  const visible = students.filter((student) => `${student.name} ${student.focus} ${student.program}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students or topics" className="pl-9" /></div><Badge variant="secondary" className="h-10 self-start px-3">{students.length} active learners</Badge></div>
      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((student) => <Card key={student.name} className="gap-0 p-5">
          <div className="flex items-start gap-3"><PersonAvatar initials={student.initials} /><div className="min-w-0 flex-1"><p className="font-semibold">{student.name}</p><p className="text-xs text-muted-foreground">{student.program}</p></div><Button size="icon" variant="ghost" aria-label={`More options for ${student.name}`}><MoreHorizontal className="size-4" /></Button></div>
          <div className="mt-4 flex items-center justify-between text-xs"><span className="text-muted-foreground">Learning progress</span><strong>{student.progress}%</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${student.progress}%` }} /></div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div className="rounded-xl bg-muted/50 p-3"><p className="text-muted-foreground">Current focus</p><p className="mt-1 font-semibold">{student.focus}</p></div><div className="rounded-xl bg-muted/50 p-3"><p className="text-muted-foreground">Sessions · Active</p><p className="mt-1 font-semibold">{student.sessions} · {student.lastActive}</p></div></div>
          {selected === student.name && <div className="mt-3 rounded-xl border border-primary/15 bg-primary/[0.03] p-3 text-xs text-muted-foreground">Learning plan: reinforce {student.focus.toLowerCase()} concepts, then review progress in the next session.</div>}
          <Button size="sm" variant="outline" className="mt-4 self-start" onClick={() => setSelected(selected === student.name ? "" : student.name)}>{selected === student.name ? "Hide learning plan" : "View learning plan"}</Button>
        </Card>)}
      </div>
      {!visible.length && <EmptyState icon={Users} title="No students found" description="Try searching by a different name, program, or subject." />}
    </div>
  )
}

function RecommendationsView({ onAddRecommendation }) {
  const [added, setAdded] = useTeacherSessionState("teacher-added-recommendations", [])
  const addRecommendation = (recommendation) => {
    onAddRecommendation(recommendation)
    setAdded((current) => [...current, recommendation.id])
  }
  return (
    <div className="space-y-5">
      <Card className="gap-0 bg-gradient-to-r from-primary/[0.08] to-accent/[0.12] p-5">
        <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles className="size-5" /></span><div><h2 className="font-semibold">Matched by learning needs</h2><p className="mt-1 text-sm text-muted-foreground">These demo suggestions connect your subject strengths to students’ recent activity.</p></div></div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        {recommendations.map((item) => <Card key={item.id} className="gap-0 p-5">
          <div className="flex items-center gap-3"><PersonAvatar initials={item.initials} /><div><p className="font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">Needs help with {item.topic}</p></div></div>
          <Badge className="mt-4 w-fit border-0 bg-accent/20 text-accent-foreground">{item.match}</Badge>
          <p className="mt-3 min-h-10 text-sm text-muted-foreground">{item.detail}</p>
          <Button className="mt-4 w-full gap-2" variant={added.includes(item.id) ? "secondary" : "default"} disabled={added.includes(item.id)} onClick={() => addRecommendation(item)}>{added.includes(item.id) ? <><CheckCircle2 className="size-4" /> Added to requests</> : <><Send className="size-4" /> Invite to a session</>}</Button>
        </Card>)}
      </div>
      <p className="text-xs text-muted-foreground">Invites are added as pending session requests in this demo workspace.</p>
    </div>
  )
}

function ReviewsView() {
  const [replies, setReplies] = useTeacherSessionState("teacher-review-replies", {})
  const [drafts, setDrafts] = useState({})
  const [replying, setReplying] = useState(null)
  const submitReply = (reviewId) => {
    const reply = (drafts[reviewId] || "").trim()
    if (!reply) return
    setReplies((current) => ({ ...current, [reviewId]: reply }))
    setReplying(null)
  }
  return (
    <div className="space-y-4">
      <Card className="flex-row items-center justify-between gap-4 p-5">
        <div><p className="text-sm text-muted-foreground">Overall teacher rating</p><div className="mt-1 flex items-center gap-2"><span className="font-display text-3xl font-bold">4.9</span><span className="flex text-amber-500">{Array.from({ length: 5 }, (_, index) => <Star key={index} className="size-4 fill-current" />)}</span></div></div>
        <Badge variant="secondary">128 reviews</Badge>
      </Card>
      {initialReviews.map((review) => <Card key={review.id} className="gap-0 p-5">
        <div className="flex items-start gap-3"><PersonAvatar initials={review.initials} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold">{review.name}</p><p className="text-xs text-muted-foreground">{review.date}</p></div><span className="flex text-amber-500">{Array.from({ length: review.rating }, (_, index) => <Star key={index} className="size-3.5 fill-current" />)}</span></div><p className="mt-3 text-sm leading-relaxed">{review.text}</p>
          {replies[review.id] ? <div className="mt-3 rounded-xl bg-muted/50 p-3 text-sm"><p className="mb-1 text-xs font-semibold text-primary">Your response</p>{replies[review.id]}</div> : replying === review.id ? <div className="mt-3 space-y-2"><textarea value={drafts[review.id] || ""} onChange={(event) => setDrafts((current) => ({ ...current, [review.id]: event.target.value }))} maxLength={400} rows={3} className="w-full resize-y rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Write a thoughtful response…" aria-label={`Reply to ${review.name}`} /><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setReplying(null)}>Cancel</Button><Button size="sm" disabled={!(drafts[review.id] || "").trim()} onClick={() => submitReply(review.id)}>Post response</Button></div></div> : <Button size="sm" variant="outline" className="mt-3 gap-2" onClick={() => setReplying(review.id)}><MessageSquareText className="size-3.5" /> Reply</Button>}
        </div></div>
      </Card>)}
      <p className="text-xs text-muted-foreground">Replies are kept in this demo session and are not published to a student account.</p>
    </div>
  )
}

function AnalyticsView() {
  const [period, setPeriod] = useState("This month")
  const [exportMessage, setExportMessage] = useState("")
  const data = period === "This week" ? weeklySessions : period === "This year" ? yearlySessions : monthlySessions
  const labels = period === "This week" ? ["M", "T", "W", "T", "F", "S", "S"] : period === "This year" ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["1", "3", "5", "7", "9", "11", "13", "15", "17", "19", "21", "23"]
  const total = data.reduce((sum, value) => sum + value, 0)
  const exportReport = () => {
    const rows = [["Period", "Sessions"], ...labels.map((label, index) => [label, data[index]])]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `teacher-analytics-${period.toLowerCase().replaceAll(" ", "-")}.csv`
    link.click()
    URL.revokeObjectURL(url)
    setExportMessage("Your analytics report has been downloaded.")
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Analytics time period">{["This week", "This month", "This year"].map((item) => <Button key={item} size="sm" variant={period === item ? "default" : "outline"} onClick={() => { setPeriod(item); setExportMessage("") }}>{item}</Button>)}</div>
        <Button size="sm" variant="outline" className="gap-2" onClick={exportReport}><ArrowDownToLine className="size-4" /> Export CSV</Button>
      </div>
      {exportMessage && <p role="status" className="text-sm text-accent-foreground">{exportMessage}</p>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={CalendarClock} label="Sessions" value={total} trend={period.toLowerCase()} />
        <StatCard icon={Users} label="Unique learners" value="38" trend="+12%" accent="accent" />
        <StatCard icon={Star} label="Avg. rating" value="4.9" trend="+0.2" accent="accent" />
        <StatCard icon={TrendingUp} label="Completion rate" value="94%" trend="+6%" />
      </div>
      <Card className="gap-0 p-5 sm:p-6">
        <div><h2 className="font-display text-lg font-semibold">Sessions completed</h2><p className="text-xs text-muted-foreground">{period} · {total} total sessions</p></div>
        <div className="mt-7 flex h-52 items-end gap-2 sm:gap-3" aria-label={`${period} completed sessions chart`}>
          {data.map((value, index) => <div key={`${labels[index]}-${index}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"><span className="text-[10px] font-medium text-muted-foreground">{value}</span><div className="chart-bar w-full max-w-10 rounded-t-lg bg-gradient-to-t from-primary to-primary/65 transition-colors hover:from-accent hover:to-accent/70" style={{ height: `${Math.max(8, (value / Math.max(...data)) * 78)}%` }} /><span className="truncate text-[10px] text-muted-foreground">{labels[index]}</span></div>)}
        </div>
      </Card>
      <p className="text-xs text-muted-foreground">Analytics are illustrative sample data for this teacher demo.</p>
    </div>
  )
}

function NotificationsView({ notifications, setNotifications, onNavigate }) {
  const unreadCount = notifications.filter((notification) => notification.unread).length
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><Badge variant="secondary">{unreadCount} unread</Badge><Button size="sm" variant="outline" disabled={!unreadCount} onClick={() => setNotifications((current) => current.map((item) => ({ ...item, unread: false })))}>Mark all as read</Button></div>
      <Card className="gap-0">
        {notifications.map((item) => <div key={item.id} className={`flex items-start gap-3 border-b border-border p-4 last:border-0 sm:p-5 ${item.unread ? "bg-primary/[0.035]" : ""}`}>
          <span className={`mt-1 size-2.5 shrink-0 rounded-full ${item.unread ? "bg-primary" : "bg-muted-foreground/25"}`} />
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{item.title}</p><span className="text-xs text-muted-foreground">{item.time}</span></div><p className="mt-1 text-sm text-muted-foreground">{item.detail}</p>
            {item.title.toLowerCase().includes("session") && <Button size="sm" variant="link" className="mt-1 h-auto p-0" onClick={() => onNavigate("Session Requests")}>Review request <ArrowRight className="ml-1 size-3.5" /></Button>}
          </div>
          {item.unread && <Button size="sm" variant="ghost" onClick={() => setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, unread: false } : notification))}>Mark read</Button>}
        </div>)}
        {!notifications.length && <div className="p-5"><EmptyState icon={CheckCircle2} title="You’re all caught up" description="New activity will appear here." /></div>}
      </Card>
    </div>
  )
}

export function TeacherDashboard({ activeTab = "Dashboard", onNavigate = () => {} }) {
  const { token, user } = useAuth()
  const [requests, setRequests] = useState(initialRequests)
  const [content, setContent] = useTeacherSessionState("teacher-content", [
    { id: "sample-1", name: "Algorithms - Week 4 Notes.pdf", size: 1258291, type: "PDF", shared: true },
    { id: "sample-2", name: "Database Systems Revision.pptx", size: 2437120, type: "PPTX", shared: false },
    { id: "sample-3", name: "Graph Theory Practice.md", size: 18432, type: "MD", shared: true },
  ])
  const [notifications, setNotifications] = useTeacherSessionState("teacher-notifications", initialNotifications)
  const [recommendationCount, setRecommendationCount] = useState(0)
  const pendingCount = requests.filter((request) => request.status === "Pending").length
  const [title, description] = headingByTab[activeTab] || headingByTab.Dashboard

  const loadSessionRequests = useCallback(async () => {
    try {
      const res = await api.teacher.getSessionRequests()
      if (Array.isArray(res?.data)) {
        const liveReqs = res.data.map(normalizeTeacherRequest)
        setRequests(liveReqs.length > 0 ? liveReqs : initialRequests)
      }
    } catch {}
  }, [])

  useEffect(() => {
    loadSessionRequests()
    const interval = setInterval(loadSessionRequests, 10000)

    let ws = null
    if (token) {
      ws = new WebSocket(getEventsWsUrl(token))
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === "session-request" && msg.request) {
            const normalized = normalizeTeacherRequest(msg.request)
            setRequests((current) => [
              normalized,
              ...current.filter((item) => item.id !== normalized.id && typeof item.id === "string"),
            ])
            setNotifications((current) => [
              {
                id: `notif-${Date.now()}`,
                title: "New live session request",
                detail: `${normalized.name} · ${normalized.topic} (${normalized.when})`,
                time: "Just now",
                unread: true,
              },
              ...current,
            ])
          } else if (msg.type === "session-request-updated" && msg.request) {
            const normalized = normalizeTeacherRequest(msg.request)
            setRequests((current) =>
              current.map((item) => (item.id === normalized.id ? normalized : item)),
            )
          }
        } catch {}
      }
    }

    return () => {
      clearInterval(interval)
      if (ws) ws.close()
    }
  }, [loadSessionRequests, setNotifications, token])

  const updateRequest = async (id, status) => {
    setRequests((current) => current.map((request) => request.id === id ? { ...request, status } : request))
    setNotifications((current) => [{ id: Date.now(), title: `Request ${status.toLowerCase()}`, detail: `You ${status.toLowerCase()} a session request.`, time: "Just now", unread: true }, ...current])
    if (typeof id === "string" && id.startsWith("req-")) {
      try {
        await api.teacher.updateSessionRequestStatus(id, status)
      } catch {}
    }
  }

  const startLiveFromRequest = async (id, existingRoomCode = null) => {
    if (existingRoomCode) {
      onNavigate("Live Classes", { roomCode: existingRoomCode })
      return
    }
    if (typeof id === "string" && id.startsWith("req-")) {
      try {
        const res = await api.teacher.startLiveFromRequest(id)
        const { request, liveSession } = res.data
        const normalized = normalizeTeacherRequest(request)
        setRequests((current) =>
          current.map((item) => (item.id === normalized.id ? normalized : item)),
        )
        onNavigate("Live Classes", { roomCode: liveSession.roomCode })
        return
      } catch {}
    }
    onNavigate("Live Classes")
  }

  const addRecommendation = (recommendation) => {
    setRequests((current) => [...current, {
      id: `recommendation-${recommendation.id}`,
      name: recommendation.name,
      initials: recommendation.initials,
      topic: recommendation.topic,
      when: "Time to be arranged",
      status: "Pending",
    }])
    setRecommendationCount((count) => count + 1)
  }

  const headerActions = useMemo(() => activeTab === "Dashboard"
    ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-2" onClick={() => onNavigate("Live Classes")}>Start live call</Button>
          <Button className="gap-2" onClick={() => onNavigate("My Content")}><FileText className="size-4" /> Upload content</Button>
        </div>
      )
    : activeTab === "Session Requests"
      ? <Badge className="w-fit border-0 bg-amber-500/10 text-amber-700 dark:text-amber-300">{pendingCount} pending</Badge>
      : activeTab === "Recommendations"
        ? <Badge variant="secondary">{recommendationCount} invited</Badge>
        : null, [activeTab, onNavigate, pendingCount, recommendationCount])

  if (activeTab === "Live Classes") return null

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <TeacherHeading title={user?.name ? `Welcome back, ${user.name}` : title} description={description}>{headerActions}</TeacherHeading>
      {activeTab === "Dashboard" && <DashboardHome requests={requests} onNavigate={onNavigate} onUpdateRequest={updateRequest} onStartLive={startLiveFromRequest} />}
      {activeTab === "My Content" && <ContentManager content={content} setContent={setContent} />}
      {activeTab === "Session Requests" && <SessionRequests requests={requests} onUpdate={updateRequest} onStartLive={startLiveFromRequest} />}
      {activeTab === "Students" && <StudentsView />}
      {activeTab === "Recommendations" && <RecommendationsView onAddRecommendation={addRecommendation} />}
      {activeTab === "Reviews" && <ReviewsView />}
      {activeTab === "Analytics" && <AnalyticsView />}
      {activeTab === "Notifications" && <NotificationsView notifications={notifications} setNotifications={setNotifications} onNavigate={onNavigate} />}
    </div>
  )
}
