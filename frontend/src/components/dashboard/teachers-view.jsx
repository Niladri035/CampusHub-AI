import { useCallback, useEffect, useMemo, useState } from "react"
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Filter,
  Search,
  Star,
  Users,
  Video,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/auth"

function getEventsWsUrl(token) {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "")
  const wsBase = apiBase.replace(/^http/i, "ws")
  return `${wsBase}/ws/events?token=${encodeURIComponent(token)}`
}

const avatarTones = ["bg-primary", "bg-accent text-accent-foreground", "bg-violet-500"]

function TeacherCard({ teacher, onBook }) {
  const [expanded, setExpanded] = useState(false)
  const initials = teacher.initials || teacher.name?.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "T"
  const subjects = Array.isArray(teacher.subjects) ? teacher.subjects : []
  const availableSlots = Array.isArray(teacher.availableSlots) ? teacher.availableSlots : []
  return (
    <Card className="interactive-card">
      <div className="flex gap-4 p-5">
        <Avatar className="size-12 shrink-0"><AvatarFallback className={`${avatarTones[(initials.charCodeAt(0) || 0) % avatarTones.length]} text-sm font-bold text-white`}>{initials}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">{teacher.name}</h2>{teacher.isAvailable && <Badge className="border-0 bg-accent/20 text-accent-foreground">Available</Badge>}</div><p className="text-xs text-muted-foreground">{teacher.department}</p></div>
            <div className="flex items-center gap-1 text-amber-500"><Star className="size-4 fill-current" /><span className="font-bold text-foreground">{teacher.rating}</span><span className="text-xs text-muted-foreground">({teacher.reviews})</span></div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">{subjects.map((subject) => <Badge key={subject} variant="secondary">{subject}</Badge>)}</div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Users className="size-3.5" />{teacher.studentsHelped || 0} students helped</span><span className="flex items-center gap-1"><CalendarClock className="size-3.5" />{teacher.sessions || 0} sessions</span><span className="flex items-center gap-1"><Clock className="size-3.5" />{availableSlots.length ? availableSlots[0] : "No open slots"}</span></div>
          {expanded && <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">{teacher.bio || "This mentor is available to help with course concepts and practice questions."}</p>}
          <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3"><button className="text-xs font-medium text-muted-foreground hover:text-primary" onClick={() => setExpanded((value) => !value)}>{expanded ? "Hide details" : "About this teacher"}</button><Button size="sm" disabled={!availableSlots.length} onClick={() => onBook({ ...teacher, availableSlots })}><CalendarClock className="mr-1.5 size-3.5" />Request session</Button></div>
        </div>
      </div>
    </Card>
  )
}

function BookingModal({ teacher, onClose, onConfirm }) {
  const [slot, setSlot] = useState("")
  const [topic, setTopic] = useState("")
  const [sending, setSending] = useState(false)
  const [booking, setBooking] = useState(null)
  const [error, setError] = useState("")

  const submit = async () => {
    setSending(true)
    setError("")
    try {
      const saved = await onConfirm({ teacherId: teacher.id, slot, topic })
      setBooking(saved)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not send this request.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md space-y-5 p-6">
        {booking ? <>
          <div className="text-center"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent/20 text-accent-foreground"><CheckCircle2 className="size-7" /></span><h2 className="mt-3 text-lg font-bold">Request sent</h2><p className="mt-1 text-sm text-muted-foreground">{teacher.name} will review your session request.</p></div>
          <div className="rounded-xl bg-muted/50 p-4 text-sm"><p><strong>Time:</strong> {booking.slot}</p><p className="mt-1"><strong>Topic:</strong> {booking.topic}</p><Badge variant="secondary" className="mt-3">Awaiting teacher confirmation</Badge></div>
          <Button className="w-full" onClick={onClose}>Done</Button>
        </> : <>
          <div className="flex items-start justify-between"><div><h2 className="text-lg font-bold">Request a session</h2><p className="text-sm text-muted-foreground">with {teacher.name}</p></div><Button size="sm" variant="ghost" onClick={onClose}>Close</Button></div>
          <div className="space-y-2"><p className="text-xs font-semibold uppercase text-muted-foreground">Available slots</p>{teacher.availableSlots.map((item) => <button key={item} type="button" onClick={() => setSlot(item)} className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm ${slot === item ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary/40"}`}>{item}{slot === item && <CheckCircle2 className="size-4" />}</button>)}</div>
          <div><label htmlFor="session-topic" className="text-xs font-semibold text-muted-foreground">What would you like help with?</label><Input id="session-topic" maxLength={120} className="mt-1.5" placeholder="e.g. Dynamic Programming" value={topic} onChange={(event) => setTopic(event.target.value)} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2"><Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button><Button className="flex-1" disabled={!slot || sending} onClick={submit}>{sending ? "Sending…" : "Send request"}</Button></div>
        </>}
      </Card>
    </div>
  )
}

export function TeachersView({ onNavigate }) {
  const { token } = useAuth()
  const [teachers, setTeachers] = useState([])
  const [sessions, setSessions] = useState([])
  const [search, setSearch] = useState("")
  const [activeDept, setActiveDept] = useState("All")
  const [availableOnly, setAvailableOnly] = useState(false)
  const [bookingTeacher, setBookingTeacher] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadData = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [teacherResponse, sessionResponse] = await Promise.all([
        api.student.getTeachers(),
        api.student.getTeacherSessions(),
      ])
      setTeachers(teacherResponse.data)
      setSessions(sessionResponse.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load teacher details.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
    const interval = setInterval(async () => {
      try {
        const sessionResponse = await api.student.getTeacherSessions()
        if (Array.isArray(sessionResponse?.data)) setSessions(sessionResponse.data)
      } catch {}
    }, 10000)

    let ws = null
    if (token) {
      ws = new WebSocket(getEventsWsUrl(token))
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === "session-request-updated" && msg.request) {
            setSessions((current) => {
              const exists = current.some((s) => s.id === msg.request.id)
              return exists
                ? current.map((s) => (s.id === msg.request.id ? msg.request : s))
                : [msg.request, ...current]
            })
          }
        } catch {}
      }
    }

    return () => {
      clearInterval(interval)
      if (ws) ws.close()
    }
  }, [loadData, token])

  const departments = useMemo(() => ["All", ...new Set(teachers.map((teacher) => teacher.department))], [teachers])
  const filtered = teachers.filter((teacher) => {
    const text = `${teacher.name} ${teacher.department} ${teacher.subjects.join(" ")}`.toLowerCase()
    return text.includes(search.toLowerCase()) && (activeDept === "All" || teacher.department === activeDept) && (!availableOnly || teacher.isAvailable)
  })

  const bookSession = async (data) => {
    const response = await api.student.bookTeacherSession(data)
    setSessions((current) => [response.data, ...current])
    return response.data
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Users className="size-5" /></span><div><h1 className="font-display text-2xl font-bold">Faculty &amp; mentors</h1><p className="text-sm text-muted-foreground">Find a subject expert, request a session, or join a live video classroom.</p></div></div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Badge className="border-0 bg-accent/20 text-accent-foreground">{teachers.filter((teacher) => teacher.isAvailable).length} with open slots</Badge>
          {onNavigate && (
            <Button size="sm" onClick={() => onNavigate("Live Classes")} className="gap-1.5">
              <Video className="size-4" />
              Live Video Classes
            </Button>
          )}
        </div>
      </div>

      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadData}>Retry</Button></div>}

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search teachers or subjects" className="pl-9" /></div><Button variant={availableOnly ? "default" : "outline"} onClick={() => setAvailableOnly((value) => !value)}><CheckCircle2 className="mr-2 size-4" />Available only</Button></div>
        <div className="flex flex-wrap items-center gap-2"><span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Filter className="size-3.5" />Department</span>{departments.map((department) => <button key={department} onClick={() => setActiveDept(department)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${activeDept === department ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{department}</button>)}</div>
      </div>

      {loading ? <div className="space-y-3" role="status" aria-label="Loading teachers">{[1, 2, 3].map((item) => <div key={item} className="skeleton-shimmer h-36 rounded-2xl" />)}</div> : <div className="space-y-3">{filtered.map((teacher) => <TeacherCard key={teacher.id} teacher={teacher} onBook={setBookingTeacher} />)}{!filtered.length && <Card className="p-10 text-center"><Users className="mx-auto size-9 text-muted-foreground/50" /><p className="mt-3 font-semibold">No teachers match those filters</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or department.</p></Card>}</div>}

      <Card>
        <div className="flex items-center justify-between px-6"><div><h2 className="font-display text-lg font-semibold">My session requests</h2><p className="text-xs text-muted-foreground">Live updates appear automatically when your teacher responds or starts a live call.</p></div><CalendarClock className="size-5 text-primary" /></div>
        <div className="space-y-2 px-6 pb-6">
          {sessions.length ? sessions.map((session) => (
            <div key={session.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 p-3">
              <div>
                <p className="text-sm font-semibold">{session.teacherName} · {session.topic}</p>
                <p className="text-xs text-muted-foreground">{session.slot}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={session.status === "Accepted" ? "default" : "secondary"}>{session.status}</Badge>
                {session.roomCode && onNavigate && (
                  <Button size="sm" onClick={() => onNavigate("Live Classes", { roomCode: session.roomCode })} className="gap-1.5">
                    <Video className="size-3.5" />
                    Join {session.roomCode}
                  </Button>
                )}
              </div>
            </div>
          )) : <p className="text-sm text-muted-foreground">You have not requested a session yet.</p>}
        </div>
      </Card>
      {bookingTeacher && <BookingModal teacher={bookingTeacher} onClose={() => setBookingTeacher(null)} onConfirm={bookSession} />}
    </div>
  )
}
