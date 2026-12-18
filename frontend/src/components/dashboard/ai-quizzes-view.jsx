import { useCallback, useEffect, useState } from "react"
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { api } from "@/lib/api"
import { demoQuizzes, demoQuizAnswers, demoQuizExplanations } from "@/lib/demo-data"

const difficultyColors = {
  Easy: "bg-accent/20 text-accent-foreground",
  Medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  Hard: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
}

export function AiQuizzesView({ onNavigate }) {
  const [quizzes, setQuizzes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [activeTab, setActiveTab] = useState("pending")
  const [activeQuiz, setActiveQuiz] = useState(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [showGenerator, setShowGenerator] = useState(false)
  const [topic, setTopic] = useState("")
  const [difficulty, setDifficulty] = useState("Medium")
  const [generating, setGenerating] = useState(false)

  const loadQuizzes = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getQuizzes()
      setQuizzes(response.data)
    } catch (loadError) {
      setQuizzes(demoQuizzes.map((quiz) => ({ ...quiz, items: quiz.items?.map((item) => ({ ...item })) })))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadQuizzes()
  }, [loadQuizzes])

  const startQuiz = async (id) => {
    setError("")
    try {
      const response = await api.student.getQuiz(id)
      setActiveQuiz(response.data)
    } catch (loadError) {
      const demoQuiz = demoQuizzes.find((quiz) => quiz.id === id)
      if (demoQuiz?.items) setActiveQuiz(demoQuiz)
      else setError("This demo quiz is unavailable.")
    } finally {
      setQuestionIndex(0)
      setAnswers({})
      setResult(null)
    }
  }

  const finishQuiz = async () => {
    if (!activeQuiz || Object.keys(answers).length !== activeQuiz.items.length) return
    setSubmitting(true)
    setError("")
    try {
      const submittedAnswers = activeQuiz.items.map((question) => ({
        questionId: question.id,
        selectedIndex: answers[question.id],
      }))
      const response = await api.student.submitQuiz(activeQuiz.id, submittedAnswers)
      setResult(response.data)
      await loadQuizzes()
    } catch (submitError) {
      const answerKey = demoQuizAnswers[activeQuiz.id] || activeQuiz.items.map((item) => item.answerIndex).filter((answer) => answer !== undefined)
      const isDemoQuiz = answerKey.length === activeQuiz.items.length
      const correctCount = isDemoQuiz
        ? activeQuiz.items.reduce((total, question, index) => total + Number(answers[question.id] === answerKey[index]), 0)
        : 0
      const score = isDemoQuiz ? Math.round((correctCount / activeQuiz.items.length) * 100) : 0
      setResult({
        score,
        correctCount,
        total: activeQuiz.items.length,
        pointsAwarded: correctCount * 10,
        feedback: activeQuiz.items.map((question, index) => {
          const correctIndex = isDemoQuiz ? answerKey[index] : -1
          const selectedIndex = answers[question.id]
          return {
            questionId: question.id,
            correctIndex,
            selectedIndex,
            isCorrect: selectedIndex === correctIndex,
            explanation: isDemoQuiz ? demoQuizExplanations[activeQuiz.id][index] : "Practice answer feedback.",
          }
        }),
      })
      setQuizzes((current) => current.map((quiz) => quiz.id === activeQuiz.id
        ? { ...quiz, status: "completed", score, attempts: (quiz.attempts || 0) + 1 }
        : quiz))
    } finally {
      setSubmitting(false)
    }
  }

  const createQuiz = async (event) => {
    event.preventDefault()
    setGenerating(true)
    setError("")
    try {
      const response = await api.student.generateQuiz({ topic, difficulty })
      setQuizzes((current) => [response.data, ...current])
    } catch (generateError) {
      const samplePrompts = [
        { prompt: `Which concept is most closely associated with ${topic}?`, options: ["Core principle", "Unrelated notation", "Random sampling", "Hardware clock"], answerIndex: 0 },
        { prompt: `Which approach is appropriate for a ${difficulty.toLowerCase()} practice problem about ${topic}?`, options: ["Guess without reading", "Apply the relevant model or algorithm", "Skip validation", "Change the requirement"], answerIndex: 1 },
        { prompt: `What should you verify after solving a ${topic} problem?`, options: ["Nothing", "Only the answer format", "The assumptions and result", "A different problem"], answerIndex: 2 },
      ]
      const id = `generated-${Date.now()}`
      setQuizzes((current) => [{
        id,
        title: `${topic} — ${difficulty}`,
        subject: topic,
        estimatedTime: "6 min",
        difficulty,
        status: "pending",
        aiGenerated: true,
        questionCount: 3,
        items: samplePrompts.map((item, index) => ({ id: `${id}-${index}`, prompt: item.prompt, options: item.options, answerIndex: item.answerIndex })),
      }, ...current])
    } finally {
      setGenerating(false)
      setTopic("")
      setShowGenerator(false)
      setActiveTab("pending")
    }
  }

  const pending = quizzes.filter((quiz) => quiz.status === "pending")
  const completed = quizzes.filter((quiz) => quiz.status === "completed")
  const average = completed.length
    ? Math.round(completed.reduce((sum, quiz) => sum + (quiz.score || 0), 0) / completed.length)
    : 0

  if (activeQuiz) {
    const currentQuestion = activeQuiz.items[questionIndex]
    const feedback = result?.feedback.find((item) => item.questionId === currentQuestion.id)
    const selected = answers[currentQuestion.id]
    const isLast = questionIndex === activeQuiz.items.length - 1

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold">{activeQuiz.title}</h1>
            <p className="text-sm text-muted-foreground">Question {questionIndex + 1} of {activeQuiz.items.length}</p>
          </div>
          <Button variant="outline" onClick={() => setActiveQuiz(null)}><ArrowLeft className="mr-2 size-4" /> Exit</Button>
        </div>
        <Progress value={((questionIndex + 1) / activeQuiz.items.length) * 100} className="h-2" />

        {result ? (
          <Card className="space-y-5 p-6">
            <div className="text-center">
              <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-accent/20 text-primary"><Trophy className="size-8" /></span>
              <h2 className="mt-4 text-2xl font-bold">{result.score >= 70 ? "Great work!" : "Keep practicing!"}</h2>
              <p className="mt-1 text-muted-foreground">You scored <strong className="text-foreground">{result.score}%</strong> · {result.correctCount}/{result.total} correct · +{result.pointsAwarded} points</p>
            </div>
            <div className="space-y-3">
              {activeQuiz.items.map((question, index) => {
                const item = result.feedback.find((entry) => entry.questionId === question.id)
                return (
                  <div key={question.id} className="rounded-xl border border-border p-4">
                    <p className="text-sm font-semibold">{index + 1}. {question.prompt}</p>
                    <p className={`mt-2 text-sm ${item?.isCorrect ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                      Your answer: {question.options[item?.selectedIndex]} {item?.isCorrect ? "✓" : ""}
                    </p>
                    {!item?.isCorrect && <p className="mt-1 text-sm text-muted-foreground">Correct answer: {question.options[item?.correctIndex]}</p>}
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item?.explanation}</p>
                  </div>
                )
              })}
            </div>
            <Button className="w-full" onClick={() => { setActiveQuiz(null); setResult(null) }}>Back to quizzes</Button>
          </Card>
        ) : (
          <Card className="space-y-5 p-5 sm:p-7">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Target className="size-4" /></span>
              <h2 className="text-base font-semibold leading-relaxed">{currentQuestion.prompt}</h2>
            </div>
            <div className="space-y-2.5">
              {currentQuestion.options.map((option, index) => (
                <button key={option} type="button" aria-pressed={selected === index} onClick={() => setAnswers((current) => ({ ...current, [currentQuestion.id]: index }))} className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors ${selected === index ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary/40 hover:bg-secondary/40"}`}>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold">{String.fromCharCode(65 + index)}</span>
                  <span className="text-sm font-medium">{option}</span>
                  {selected === index && <CheckCircle2 className="ml-auto size-4 shrink-0" />}
                </button>
              ))}
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex justify-end">
              <Button disabled={selected === undefined || submitting} onClick={() => {
                setError("")
                if (isLast) finishQuiz()
                else setQuestionIndex((current) => current + 1)
              }}>
                {submitting ? "Submitting…" : isLast ? "Submit quiz" : "Next question"} <ChevronRight className="ml-1 size-4" />
              </Button>
            </div>
          </Card>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Brain className="size-5" /></span>
          <div><h1 className="font-display text-2xl font-bold">Practice quizzes</h1><p className="text-sm text-muted-foreground">Answer questions, get instant feedback, and earn points.</p></div>
        </div>
        <Button className="gap-2 self-start sm:self-auto" onClick={() => setShowGenerator((value) => !value)}><Sparkles className="size-4" /> Create quiz</Button>
      </div>

      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadQuizzes}>Retry</Button></div>}

      {showGenerator && (
        <Card className="p-5">
          <form onSubmit={createQuiz} className="grid gap-3 sm:grid-cols-[1fr_160px_auto]">
            <Input required maxLength={100} value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Topic, e.g. Dynamic Programming" />
            <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              {["Easy", "Medium", "Hard"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <Button disabled={generating || !topic.trim()}>{generating ? "Creating…" : "Generate"}</Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">OpenAI generates custom questions when configured; without a key, available local question sets are used.</p>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "To practice", value: pending.length, icon: Clock, tone: "text-amber-600 bg-amber-500/10" },
          { label: "Completed", value: completed.length, icon: CheckCircle2, tone: "text-accent-foreground bg-accent/20" },
          { label: "Average score", value: `${average}%`, icon: Trophy, tone: "text-primary bg-primary/10" },
          { label: "AI generated", value: quizzes.filter((quiz) => quiz.aiGenerated).length, icon: Zap, tone: "text-violet-600 bg-violet-500/10" },
        ].map((stat) => <Card key={stat.label} className="p-4"><div className="flex items-center gap-3"><span className={`flex size-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="size-4" /></span><div><p className="text-xs text-muted-foreground">{stat.label}</p><p className="text-xl font-bold">{stat.value}</p></div></div></Card>)}
      </div>

      <div className="flex gap-1 rounded-2xl bg-secondary p-1 w-fit">
        {[["pending", `To practice (${pending.length})`], ["completed", `Completed (${completed.length})`]].map(([id, label]) => (
          <button key={id} onClick={() => setActiveTab(id)} className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${activeTab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-background/70"}`}>{label}</button>
        ))}
      </div>

      {loading ? <div className="space-y-3" role="status" aria-label="Loading quizzes">{[1, 2, 3].map((item) => <div key={item} className="skeleton-shimmer h-24 rounded-2xl" />)}</div> : (
        <div className="space-y-3">
          {(activeTab === "pending" ? pending : completed).map((quiz) => (
            <Card key={quiz.id} className="interactive-card">
              <div className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Brain className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-bold">{quiz.title}</h2>{quiz.aiGenerated && <Badge variant="secondary" className="gap-1"><Sparkles className="size-3" /> AI</Badge>}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>{quiz.subject}</span><span>·</span><span>{quiz.questionCount} questions</span><span>·</span><span>{quiz.estimatedTime}</span><Badge className={`border-0 ${difficultyColors[quiz.difficulty]}`}>{quiz.difficulty}</Badge></div>
                </div>
                {quiz.status === "completed" && <div className="mr-2 text-right"><p className="text-xl font-extrabold text-primary">{quiz.score}%</p><p className="text-xs text-muted-foreground">{quiz.attempts || 1} attempt{(quiz.attempts || 1) === 1 ? "" : "s"}</p></div>}
                <Button size="sm" variant={quiz.status === "completed" ? "outline" : "default"} onClick={() => startQuiz(quiz.id)}><RotateCcw className="mr-1.5 size-3.5" />{quiz.status === "completed" ? "Retry" : "Start"}</Button>
              </div>
            </Card>
          ))}
          {(activeTab === "pending" ? pending : completed).length === 0 && <Card className="p-10 text-center"><p className="font-semibold">No quizzes in this list yet</p><p className="mt-1 text-sm text-muted-foreground">Create a quiz to get started.</p></Card>}
        </div>
      )}
      <Button variant="ghost" className="gap-2" onClick={() => onNavigate?.("Analytics")}><Trophy className="size-4" /> View learning analytics</Button>
    </div>
  )
}
