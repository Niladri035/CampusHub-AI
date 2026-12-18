import { useCallback, useEffect, useState } from "react"
import {
  BarChart3,
  Brain,
  Calendar,
  Clock,
  Flame,
  Lightbulb,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { StatCard } from "./stat-card"
import { api } from "@/lib/api"

const subjectTones = ["bg-primary", "bg-accent", "bg-violet-500", "bg-orange-500", "bg-cyan-500"]

function MiniBarChart({ data }) {
  const maximum = Math.max(...data.map((item) => item.hours), 1)
  return (
    <div className="flex h-36 items-end gap-2">
      {data.map((item, index) => (
        <div key={item.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <span className="text-[10px] font-semibold text-muted-foreground">{item.hours}h</span>
          <div className={`chart-bar w-full rounded-t-lg ${index % 2 ? "bg-accent" : "bg-primary"}`} style={{ height: `${Math.max(8, (item.hours / maximum) * 100)}%` }} title={`${item.hours} study hours`} />
          <span className="text-[10px] font-medium text-muted-foreground">{item.day}</span>
        </div>
      ))}
    </div>
  )
}

export function AnalyticsView({ onNavigate }) {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadAnalytics = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getAnalytics()
      setAnalytics(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load learning analytics.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  if (loading) return <div className="space-y-5" role="status" aria-label="Loading analytics"><div className="skeleton-shimmer h-20 rounded-2xl" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="skeleton-shimmer h-24 rounded-2xl" />)}</div><div className="skeleton-shimmer h-80 rounded-2xl" /></div>
  if (!analytics) return <Card className="mx-auto max-w-xl p-8 text-center"><h1 className="text-xl font-bold">Analytics unavailable</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p><Button className="mt-5" onClick={loadAnalytics}>Retry</Button></Card>

  const avgMastery = analytics.subjectMastery.length
    ? Math.round(analytics.subjectMastery.reduce((sum, item) => sum + item.mastery, 0) / analytics.subjectMastery.length)
    : 0
  const lowestSubject = [...analytics.subjectMastery].sort((a, b) => a.mastery - b.mastery)[0]
  const latestQuiz = analytics.quizHistory[0]

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BarChart3 className="size-5" /></span><div><h1 className="font-display text-2xl font-bold">Learning analytics</h1><p className="text-sm text-muted-foreground">Progress and practice data from your demo student account.</p></div></div>
        <Badge variant="secondary" className="self-start gap-1 sm:self-auto"><Calendar className="size-3.5" /> This week</Badge>
      </div>
      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadAnalytics}>Retry</Button></div>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Flame} label="Study streak" value={`${analytics.studyStreak} days`} trend="Current demo streak" accent="accent" />
        <StatCard icon={Brain} label="Completed quizzes" value={analytics.quizzesCompleted} trend="Attempts tracked" />
        <StatCard icon={Target} label="Average quiz score" value={`${analytics.averageQuizScore}%`} trend={`${avgMastery}% avg mastery`} accent="accent" />
        <StatCard icon={Clock} label="Study hours (week)" value={`${analytics.totalStudyHours.toFixed(1)}h`} trend="Weekly sample activity" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-6"><div className="flex items-center gap-2"><Clock className="size-4 text-primary" /><h2 className="font-display text-lg font-semibold">Study hours by day</h2></div><span className="text-sm font-bold text-primary">{analytics.totalStudyHours.toFixed(1)}h total</span></div>
          <div className="px-6 pb-3 pt-1"><MiniBarChart data={analytics.weeklyHours} /></div>
          <p className="px-6 pb-5 text-xs text-muted-foreground">Weekly activity is sample data in this in-memory demo.</p>
        </Card>
        <Card className="border-primary/15 bg-gradient-to-br from-primary/5 to-accent/10">
          <div className="flex items-center gap-2 px-6"><Lightbulb className="size-4 text-primary" /><h2 className="font-display text-lg font-semibold">Focus insight</h2></div>
          <div className="space-y-3 px-6 pb-6">
            {lowestSubject ? <div className="rounded-xl border border-border bg-card/80 p-4"><p className="text-sm font-semibold">Review {lowestSubject.subject}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">It currently has your lowest mastery score at {lowestSubject.mastery}%. A short practice set can help reinforce the fundamentals.</p></div> : <p className="text-sm text-muted-foreground">Complete a quiz to unlock a personalized focus insight.</p>}
            {latestQuiz && <div className="rounded-xl border border-border bg-card/80 p-4"><p className="text-xs text-muted-foreground">Latest quiz</p><p className="mt-1 truncate text-sm font-semibold">{latestQuiz.title}</p><p className="mt-1 text-xs text-muted-foreground">Score: {latestQuiz.score}%</p></div>}
            <Button size="sm" variant="outline" className="w-full" onClick={() => onNavigate?.("AI Quizzes")}>Practice now</Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between px-6"><div className="flex items-center gap-2"><Target className="size-4 text-primary" /><h2 className="font-display text-lg font-semibold">Subject mastery</h2></div><Badge variant="secondary">Avg {avgMastery}%</Badge></div>
          <div className="space-y-4 px-6 pb-6">{analytics.subjectMastery.map((subject, index) => <div key={subject.subject}><div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{subject.subject}</span><span className="flex items-center gap-2"><span className={`flex items-center gap-0.5 text-xs font-semibold ${subject.change >= 0 ? "text-emerald-600" : "text-rose-600"}`}>{subject.change >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}{subject.change > 0 ? "+" : ""}{subject.change}%</span><strong>{subject.mastery}%</strong></span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${subjectTones[index % subjectTones.length]}`} style={{ width: `${subject.mastery}%` }} /></div></div>)}</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between px-6"><div className="flex items-center gap-2"><Brain className="size-4 text-primary" /><h2 className="font-display text-lg font-semibold">Recent quiz attempts</h2></div><Badge variant="secondary">{analytics.quizHistory.length} shown</Badge></div>
          <div className="divide-y divide-border">{analytics.quizHistory.map((quiz) => <div key={quiz.id} className="flex items-center justify-between gap-3 px-6 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{quiz.title}</p><p className="text-xs text-muted-foreground">{quiz.subject}{quiz.date ? ` · ${new Date(quiz.date).toLocaleDateString()}` : ""}</p></div><span className={`shrink-0 text-lg font-extrabold ${quiz.score >= 80 ? "text-emerald-600" : quiz.score >= 65 ? "text-amber-500" : "text-rose-500"}`}>{quiz.score}%</span></div>)}
            {!analytics.quizHistory.length && <p className="px-6 py-8 text-center text-sm text-muted-foreground">No quiz attempts yet. Complete a practice quiz to see your results here.</p>}
          </div>
          <div className="px-6 pb-5"><Button size="sm" variant="ghost" className="w-full" onClick={() => onNavigate?.("AI Quizzes")}>View quizzes</Button></div>
        </Card>
      </div>
    </div>
  )
}
