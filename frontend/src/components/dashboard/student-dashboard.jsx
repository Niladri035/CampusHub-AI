import { useCallback, useEffect, useState } from "react"
import {
  ArrowRight,
  Brain,
  CalendarClock,
  CheckCircle2,
  FileText,
  Flame,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { StatCard } from "./stat-card"
import { api } from "@/lib/api"
import { demoStudentDashboard } from "@/lib/demo-data"

export function StudentDashboard({ onNavigate }) {
  const [dashboard, setDashboard] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState("")

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    setError("")
    try {
      const response = await api.student.getDashboard()
      setDashboard(response.data)
    } catch (loadError) {
      setDashboard({ ...demoStudentDashboard, revisionPlan: demoStudentDashboard.revisionPlan.map((task) => ({ ...task })) })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const regeneratePlan = async () => {
    setIsGenerating(true)
    setError("")
    try {
      const response = await api.student.regeneratePlan()
      setDashboard((current) => current ? { ...current, revisionPlan: response.data } : current)
    } catch (requestError) {
      setDashboard((current) => current ? {
        ...current,
        revisionPlan: [
          { id: "demo-plan-1", day: "Today", task: "Dynamic Programming — 45 min", done: false },
          { id: "demo-plan-2", day: "Tomorrow", task: "DBMS Normalization — 30 min", done: false },
          { id: "demo-plan-3", day: "Wed", task: "Networks recap quiz — 20 min", done: false },
        ],
      } : current)
    } finally {
      setIsGenerating(false)
    }
  }

  const toggleTask = async (task) => {
    setError("")
    try {
      const response = await api.student.updateRevisionTask(task.id, !task.done)
      setDashboard((current) => current ? {
        ...current,
        revisionPlan: current.revisionPlan.map((item) => item.id === task.id ? response.data : item),
        stats: { ...current.stats, points: response.points },
      } : current)
    } catch (requestError) {
      setDashboard((current) => current ? {
        ...current,
        revisionPlan: current.revisionPlan.map((item) => item.id === task.id ? { ...item, done: !task.done } : item),
      } : current)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading student dashboard">
        <div className="skeleton-shimmer h-20 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => <div key={item} className="skeleton-shimmer h-24 rounded-2xl" />)}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="skeleton-shimmer h-72 rounded-2xl lg:col-span-2" />
          <div className="skeleton-shimmer h-72 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (!dashboard) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">Student dashboard unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error || "Start the backend, then try again."}</p>
        <Button className="mt-5 gap-2" onClick={loadDashboard}>
          <RefreshCw className="size-4" /> Retry
        </Button>
      </Card>
    )
  }

  const { profile, stats, weakTopics, revisionPlan, recentActivity, recommendations } = dashboard

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div>
          <Badge className="mb-3 gap-1 border-0 bg-accent/20 text-accent-foreground">
            <Sparkles className="size-3" /> Your learning space
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Welcome back, {profile.name.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">A focused next step makes a great study session. Pick up where you left off.</p>
        </div>
        <Button onClick={() => onNavigate?.("AI Doubt Solver")} className="gap-2 self-start sm:self-auto">
          <Sparkles className="size-4" /> Ask a course question
        </Button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={loadDashboard}>Retry</Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Flame} label="Study streak" value={stats.streak} trend="Keep it going" accent="accent" animateIcon />
        <StatCard icon={Brain} label="Quizzes taken" value={stats.quizzesTaken} trend="Server tracked" />
        <StatCard icon={TrendingUp} label="Avg. confidence" value={stats.avgConfidence} trend="Across attempts" accent="accent" />
        <StatCard icon={Trophy} label="Points" value={stats.points.toLocaleString()} trend={`Rank ${stats.rank}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="interactive-card lg:col-span-2">
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles className="size-4" /></span>
              <div>
                <h2 className="font-display text-lg font-semibold">Course-note doubt solver</h2>
                <p className="text-xs text-muted-foreground">Search indexed notes; optionally add an AI provider.</p>
              </div>
            </div>
            <Badge variant="secondary">Notes search</Badge>
          </div>
          <div className="mx-6 my-5 rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/5 to-accent/10 p-5">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background text-primary"><FileText className="size-4" /></span>
              <div>
                <p className="text-sm font-semibold">Ask about concepts in your course materials</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Answers include matching note excerpts. Add an OpenAI API key to get generated explanations grounded in those notes.</p>
              </div>
            </div>
          </div>
          <div className="px-6 pb-6">
            <Button variant="outline" className="w-full gap-2" onClick={() => onNavigate?.("AI Doubt Solver")}>
              Open doubt solver <ArrowRight className="size-4" />
            </Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground"><CalendarClock className="size-4" /></span>
              <h2 className="font-display text-lg font-semibold">Revision plan</h2>
            </div>
            <Button size="icon" variant="ghost" aria-label="Regenerate revision plan" disabled={isGenerating} onClick={regeneratePlan}>
              <RefreshCw className={`size-4 ${isGenerating ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <div className="space-y-2 px-6 pb-4">
            {revisionPlan.map((task) => (
              <button key={task.id} type="button" aria-pressed={task.done} onClick={() => toggleTask(task)} className="group flex w-full items-start gap-3 rounded-xl p-2 text-left transition-colors hover:bg-secondary/70">
                <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${task.done ? "border-accent bg-accent text-accent-foreground" : "border-border group-hover:border-primary"}`}>
                  {task.done && <CheckCircle2 className="size-3.5" />}
                </span>
                <span>
                  <span className="block text-xs font-medium text-muted-foreground">{task.day}</span>
                  <span className={`text-sm ${task.done ? "text-muted-foreground line-through" : "font-medium"}`}>{task.task}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="px-6 pb-6">
            <Button variant="secondary" className="w-full" disabled={isGenerating} onClick={regeneratePlan}>
              {isGenerating ? "Building plan…" : "Refresh plan"}
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-6">
            <div className="flex items-center gap-2"><Target className="size-4 text-primary" /><h2 className="font-display text-lg font-semibold">Focus topics</h2></div>
            <Badge variant="secondary">Based on your progress</Badge>
          </div>
          <div className="space-y-4 px-6 pb-6">
            {weakTopics.map((topic) => (
              <button key={topic.topic} onClick={() => onNavigate?.("AI Quizzes")} className="group w-full rounded-xl p-2 text-left transition-colors hover:bg-secondary/50">
                <span className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold group-hover:text-primary">{topic.topic}</span>
                  <span className="shrink-0 text-muted-foreground">{topic.subject} · {topic.mastery}%</span>
                </span>
                <Progress value={topic.mastery} className="h-2" />
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-2 px-6"><TrendingUp className="size-4 text-primary" /><h2 className="font-display text-lg font-semibold">Recent activity</h2></div>
          <div className="space-y-3 px-6 pb-6">
            {recentActivity.length ? recentActivity.map((item) => (
              <div key={item.id} className="flex items-start gap-3 rounded-xl bg-muted/40 p-3">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><CheckCircle2 className="size-4" /></span>
                <div><p className="text-sm font-medium">{item.label}</p><p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</p></div>
              </div>
            )) : <p className="text-sm text-muted-foreground">Your learning actions will appear here.</p>}
            {!!recommendations.length && (
              <Button variant="outline" className="w-full gap-2" onClick={() => onNavigate?.("AI Quizzes")}>
                Practice a focus topic <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
