import { useCallback, useEffect, useState } from "react"
import {
  Bell,
  BookOpen,
  CheckCheck,
  Clock3,
  MessagesSquare,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { api } from "@/lib/api"

const typeMeta = {
  ai: { label: "AI", icon: Sparkles, tab: "AI Doubt Solver" },
  quiz: { label: "Quiz", icon: BookOpen, tab: "AI Quizzes" },
  study: { label: "Study group", icon: MessagesSquare, tab: "Study Groups" },
  session: { label: "Session", icon: UserCheck, tab: "Teachers" },
  achievement: { label: "Achievement", icon: Trophy, tab: "Achievements" },
  resource: { label: "Notes", icon: BookOpen, tab: "Knowledge Base" },
}

export function NotificationsView({ onNavigate }) {
  const [notifications, setNotifications] = useState([])
  const [filter, setFilter] = useState("all")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getNotifications()
      setNotifications(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load notifications.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const unreadCount = notifications.filter((notification) => !notification.read).length
  const filtered = notifications.filter((notification) => {
    if (filter === "unread") return !notification.read
    if (filter === "learning") return ["ai", "quiz", "resource", "achievement"].includes(notification.type)
    if (filter === "sessions") return ["session", "study"].includes(notification.type)
    return true
  })

  const markRead = async (id, read) => {
    setError("")
    try {
      const response = await api.student.updateNotification(id, read)
      setNotifications((current) => current.map((item) => item.id === id ? response.data : item))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update notification.")
    }
  }

  const markAllRead = async () => {
    setError("")
    try {
      const response = await api.student.markAllNotificationsRead()
      setNotifications(response.data)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not mark notifications as read.")
    }
  }

  const removeNotification = async (id) => {
    setError("")
    try {
      await api.student.deleteNotification(id)
      setNotifications((current) => current.filter((item) => item.id !== id))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not delete notification.")
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Bell className="size-5" /></span><div><h1 className="font-display text-2xl font-bold">Notifications</h1><p className="text-sm text-muted-foreground">Updates from quizzes, notes, groups, and session requests.</p></div></div>
        {unreadCount > 0 && <Button variant="outline" className="self-start gap-2 sm:self-auto" onClick={markAllRead}><CheckCheck className="size-4" />Mark all read</Button>}
      </div>

      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadNotifications}>Retry</Button></div>}

      <div className="flex flex-wrap gap-2">{[
        ["all", "All", notifications.length],
        ["unread", "Unread", unreadCount],
        ["learning", "Learning", notifications.filter((item) => ["ai", "quiz", "resource", "achievement"].includes(item.type)).length],
        ["sessions", "Community", notifications.filter((item) => ["session", "study"].includes(item.type)).length],
      ].map(([id, label, count]) => <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filter === id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{label} <span className="ml-1 opacity-70">{count}</span></button>)}</div>

      {loading ? <div className="space-y-3" role="status" aria-label="Loading notifications">{[1, 2, 3].map((item) => <div key={item} className="skeleton-shimmer h-28 rounded-2xl" />)}</div> : <div className="space-y-3">
        {filtered.map((notification) => {
          const meta = typeMeta[notification.type] || { label: "Update", icon: Bell, tab: "Dashboard" }
          const Icon = meta.icon
          return (
            <Card key={notification.id} className={`relative overflow-hidden transition-colors ${notification.read ? "" : "border-primary/20 bg-primary/[0.03]"}`}>
              {!notification.read && <span className="absolute inset-y-0 left-0 w-1 bg-primary" />}
              <div className="flex items-start gap-4 p-4 sm:p-5">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${notification.read ? "bg-secondary text-muted-foreground" : "bg-primary/10 text-primary"}`}><Icon className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><h2 className="text-sm font-bold">{notification.title}</h2><Badge variant="secondary">{meta.label}</Badge></div><span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="size-3" />{new Date(notification.createdAt).toLocaleString()}</span></div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{notification.message}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <Button size="sm" variant="ghost" className="h-8 px-2 text-primary" onClick={() => { if (!notification.read) markRead(notification.id, true); onNavigate?.(meta.tab) }}>Open {meta.label.toLowerCase()} <span aria-hidden="true">→</span></Button>
                    <div className="flex items-center gap-3">{!notification.read && <button className="text-xs text-muted-foreground hover:text-foreground" onClick={() => markRead(notification.id, true)}>Mark read</button>}<button aria-label="Delete notification" className="text-muted-foreground hover:text-destructive" onClick={() => removeNotification(notification.id)}><Trash2 className="size-4" /></button></div>
                  </div>
                </div>
              </div>
            </Card>
          )
        })}
        {!filtered.length && <Card className="p-10 text-center"><CheckCheck className="mx-auto size-9 text-accent-foreground" /><p className="mt-3 font-semibold">You’re all caught up</p><p className="mt-1 text-sm text-muted-foreground">There are no notifications in this filter.</p></Card>}
      </div>}
    </div>
  )
}
