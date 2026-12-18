import { BookOpen, GraduationCap, Home, RefreshCw, Sparkles } from "lucide-react"
import { Link } from "react-router-dom"
import { buttonVariants } from "@/components/ui/button"

export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-6 py-16 text-center">
      <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 size-72 rounded-full bg-accent/15 blur-3xl" />
      <div className="relative mx-auto max-w-lg">
        <div className="study-mascot relative mx-auto mb-8 flex size-36 items-center justify-center rounded-[2.5rem] border border-primary/10 bg-card shadow-2xl shadow-primary/10">
          <div className="brand-gradient flex size-20 items-center justify-center rounded-3xl text-white shadow-lg shadow-primary/20">
            <BookOpen className="size-10" aria-hidden="true" />
          </div>
          <span className="absolute -right-3 top-2 flex size-10 items-center justify-center rounded-2xl bg-accent/25 text-accent-foreground shadow-sm">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <span className="absolute -bottom-3 -left-3 flex size-11 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-md">
            <GraduationCap className="size-6" aria-hidden="true" />
          </span>
        </div>

        <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent-foreground">404 · Study break</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          This page wandered off.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
          No worries — your next learning adventure is just one click away.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/dashboard"
            className={buttonVariants({
              size: "lg",
              className: "h-11 rounded-xl px-5 shadow-lg shadow-primary/20",
            })}
          >
            <Home className="size-4" aria-hidden="true" />
            Go to dashboard
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={buttonVariants({
              size: "lg",
              variant: "outline",
              className: "retry-wiggle h-11 rounded-xl px-5",
            })}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    </main>
  )
}
