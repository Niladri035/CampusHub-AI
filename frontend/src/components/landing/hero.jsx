import { ArrowRight, Sparkles, FileText, BadgeCheck, Quote } from "lucide-react"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"

export function Hero() {
  return (
    <section className="hero-surface border-b border-border text-primary-foreground">
      <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0 opacity-[0.08]" />
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-8 lg:px-8 lg:py-28">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm shadow-accent/10">
            <Sparkles className="size-3.5" aria-hidden="true" />
            A smarter learning hub for your campus
          </span>

          <h1 className="mt-6 font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Make campus learning feel{" "}
            <span className="text-accent">effortless.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-primary-foreground/80 text-pretty">
            Find answers in your course notes, practice with personalized quizzes,
            and connect with the right teacher. Students, teachers, and admins get
            the tools they need in one welcoming space.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className={buttonVariants({
                size: "lg",
                className: "group h-11 rounded-xl bg-accent px-5 font-semibold text-accent-foreground shadow-lg shadow-slate-950/15 transition-transform hover:-translate-y-0.5 hover:bg-accent/90",
              })}
            >
              Choose your dashboard
              <ArrowRight
                className="ml-1 size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <a
              href="#features"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white/15"
            >
              Explore features
            </a>
          </div>
          <p className="mt-3 text-xs text-primary-foreground/70">
            No account needed for the demo. Choose Student, Teacher, or Admin.
          </p>

          <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
            {[
              { value: "3", label: "role dashboards" },
              { value: "AI", label: "note-based learning" },
              { value: "1 hub", label: "for your campus" },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-display text-2xl font-bold">{stat.value}</dd>
                <p className="mt-1 text-xs text-primary-foreground/70">
                  {stat.label}
                </p>
              </div>
            ))}
          </dl>
        </div>

        {/* Chat mockup */}
        <div className="relative">
          <div className="hero-chat-card rounded-2xl border border-white/60 bg-card/95 p-4 text-card-foreground backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Sparkles className="size-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold">Ask CampusHub</span>
              </div>
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                RAG mode
              </span>
            </div>

            <div className="space-y-4 py-4">
              <div className="ml-auto max-w-[80%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                Explain the difference between TCP and UDP from Unit 3.
              </div>

              <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-muted px-4 py-3 text-sm leading-relaxed text-foreground">
                <p>
                  TCP is connection-oriented and guarantees ordered, reliable
                  delivery via acknowledgements, while UDP is connectionless and
                  prioritizes speed over reliability.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs text-muted-foreground">
                    <FileText className="size-3" aria-hidden="true" />
                    CN_Unit3.pdf · p.14
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs text-muted-foreground">
                    <FileText className="size-3" aria-hidden="true" />
                    Networks_Lecture.pptx · slide 8
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-accent/25 bg-accent/10 px-4 py-2.5">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <BadgeCheck className="size-4 text-accent" aria-hidden="true" />
                  Confidence
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-border">
                    <div className="h-full w-[92%] rounded-full bg-accent" />
                  </div>
                  <span className="text-sm font-semibold text-accent">92%</span>
                </div>
              </div>
            </div>
          </div>

          {/* floating card */}
          <div className="interactive-card absolute -bottom-6 -left-6 hidden max-w-[220px] rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xl sm:block">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Quote className="size-3.5 text-primary" aria-hidden="true" />
              Weak topic detected
            </div>
            <p className="mt-1.5 text-sm font-medium leading-snug">
              You&apos;ve missed 4 questions on Subnetting. Want a focused quiz?
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
