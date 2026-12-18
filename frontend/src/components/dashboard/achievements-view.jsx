import { useCallback, useEffect, useMemo, useState } from "react"
import { Flame, Lock, Star, Target, Trophy, Users } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { api } from "@/lib/api"

const icons = { flame: Flame, target: Target, star: Star, users: Users }
const tones = {
  orange: "text-orange-500 bg-orange-500/10 border-orange-200 dark:border-orange-900/40",
  blue: "text-primary bg-primary/10 border-primary/20",
  mint: "text-accent-foreground bg-accent/20 border-accent/30",
  purple: "text-violet-500 bg-violet-500/10 border-violet-200 dark:border-violet-900/40",
}

export function AchievementsView({ onNavigate }) {
  const [data, setData] = useState(null)
  const [filter, setFilter] = useState("all")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadAchievements = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getAchievements()
      setData(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load achievements.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAchievements()
  }, [loadAchievements])

  const achievements = data?.achievements || []
  const earned = achievements.filter((item) => item.unlocked)
  const shown = useMemo(() => achievements.filter((item) => filter === "all" || (filter === "earned" ? item.unlocked : !item.unlocked)), [achievements, filter])

  if (loading) return <div className="space-y-5" role="status" aria-label="Loading achievements"><div className="skeleton-shimmer h-20 rounded-2xl" /><div className="grid gap-4 sm:grid-cols-2">{[1, 2, 3, 4].map((item) => <div key={item} className="skeleton-shimmer h-32 rounded-2xl" />)}</div></div>
  if (!data) return <Card className="mx-auto max-w-xl p-8 text-center"><h1 className="text-xl font-bold">Achievements unavailable</h1><p className="mt-2 text-sm text-muted-foreground">{error}</p><Button className="mt-5" onClick={loadAchievements}>Retry</Button></Card>

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-amber-500/10 via-card to-primary/10 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600"><Trophy className="size-5" /></span><div><h1 className="font-display text-2xl font-bold">Achievements</h1><p className="text-sm text-muted-foreground">{earned.length} of {achievements.length} milestones unlocked</p></div></div>
        <Badge className="self-start border-0 bg-primary/10 px-3 py-1.5 text-primary sm:self-auto"><Star className="mr-1.5 size-3.5" />{data.summary.points.toLocaleString()} points · Rank #{data.summary.rank}</Badge>
      </div>
      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadAchievements}>Retry</Button></div>}

      <Card className="border-primary/15 bg-gradient-to-r from-primary/5 to-accent/10">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Trophy className="size-6" /></span>
          <div className="flex-1"><h2 className="font-semibold">Keep building your learning streak</h2><p className="mt-1 text-sm text-muted-foreground">Quizzes, revision tasks, and study groups contribute to your demo milestones.</p></div>
          <Button variant="outline" onClick={() => onNavigate?.("AI Quizzes")}>Practice a quiz</Button>
        </div>
      </Card>

      <div className="flex gap-1 rounded-2xl bg-secondary p-1 w-fit">
        {[["all", `All (${achievements.length})`], ["earned", `Unlocked (${earned.length})`], ["locked", `In progress (${achievements.length - earned.length})`]].map(([id, label]) => <button key={id} onClick={() => setFilter(id)} className={`rounded-xl px-4 py-2 text-xs font-semibold ${filter === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{label}</button>)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {shown.map((achievement) => {
          const Icon = icons[achievement.icon] || Star
          const tone = tones[achievement.color] || tones.blue
          return (
            <Card key={achievement.id} className={`interactive-card relative border ${achievement.unlocked ? tone.split(" ").find((value) => value.startsWith("border-")) : "opacity-80"}`}>
              <span className="absolute right-4 top-4 text-muted-foreground">{achievement.unlocked ? <Trophy className="size-4 text-amber-500" /> : <Lock className="size-4" />}</span>
              <div className="flex gap-4 p-5">
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${tone.split(" ").slice(0, 2).join(" ")}`}><Icon className="size-6" /></span>
                <div className="min-w-0 flex-1 pr-5">
                  <h2 className="font-bold">{achievement.title}</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{achievement.description}</p>
                  <div className="mt-4 flex items-center justify-between text-xs"><span className="font-semibold">{achievement.unlocked ? "Unlocked" : "Progress"}</span><span className="text-muted-foreground">{achievement.progress.toLocaleString()} / {achievement.target.toLocaleString()}</span></div>
                  <Progress value={(achievement.progress / achievement.target) * 100} className="mt-1.5 h-2" />
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
