import { useState } from "react"
import Link from "next/link"
import { ArrowRight, GraduationCap, Presentation, ShieldCheck, Check } from "lucide-react"

const roles = [
  {
    id: "student",
    demoPath: "/dashboard",
    roleName: "Student",
    label: "Students",
    icon: GraduationCap,
    headline: "Study smarter, doubt-free.",
    desc: "Everything a learner needs to move from confusion to confidence.",
    points: [
      "Ask doubts and get cited, confidence-scored answers",
      "Auto-generated MCQs and flashcards from your notes",
      "Personalized weak-topic dashboard and revision plans",
      "Streaks, badges, points, and subject leaderboards",
    ],
  },
  {
    id: "teacher",
    demoPath: "/teacher",
    roleName: "Teacher",
    label: "Teachers",
    icon: Presentation,
    headline: "Amplify your reach.",
    desc: "Share expertise, get discovered, and mentor where it matters.",
    points: [
      "Rich profile with expertise, subjects, and availability",
      "Get recommended to students when AI confidence is low",
      "Approve session bookings with Google Meet integration",
      "Collect ratings and written reviews from learners",
    ],
  },
  {
    id: "admin",
    demoPath: "/admin",
    roleName: "Admin",
    label: "Admins",
    icon: ShieldCheck,
    headline: "Govern with confidence.",
    desc: "Full control over content, users, and platform health.",
    points: [
      "Centralized dashboard with user and content management",
      "Content moderation, reports, and audit logs",
      "Role-based access control and secure file uploads",
      "Rate limiting, input validation, and API monitoring",
    ],
  },
]

export function Roles() {
  const [active, setActive] = useState("student")
  const current = roles.find((r) => r.id === active) || roles[0]

  return (
    <section id="roles" className="border-b border-border bg-background">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-sm font-semibold uppercase tracking-wider text-accent">
            Built for everyone
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            One platform, three tailored experiences
          </h2>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-2" role="tablist" aria-label="User roles">
          {roles.map((role) => {
            const selected = role.id === active
            return (
              <button
                key={role.id}
                id={`${role.id}-tab`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="role-details"
                onClick={() => setActive(role.id)}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                  selected
                    ? "brand-gradient text-white shadow-primary/20"
                    : "border border-border bg-card text-secondary-foreground hover:border-accent/50 hover:bg-accent/10"
                }`}
              >
                <role.icon className="size-4" aria-hidden="true" />
                {role.label}
              </button>
            )
          })}
        </div>

        <div
          id="role-details"
          role="tabpanel"
          aria-labelledby={`${active}-tab`}
          className="interactive-card mt-10 grid items-center gap-8 rounded-3xl border border-border bg-card/90 p-8 backdrop-blur-sm lg:grid-cols-2 lg:p-12"
        >
          <div>
            <span className="brand-gradient flex size-12 items-center justify-center rounded-2xl text-white shadow-md shadow-primary/20">
              <current.icon className="size-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {current.headline}
            </h3>
            <p className="mt-3 text-lg leading-relaxed text-muted-foreground text-pretty">
              {current.desc}
            </p>
          </div>

          <div>
            <ul className="grid gap-3">
              {current.points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 rounded-xl border border-border bg-background/80 p-4 transition-colors hover:border-accent/50 hover:bg-accent/5"
                >
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-foreground">
                    <Check className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm leading-relaxed text-foreground">
                    {point}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href={current.demoPath}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90"
            >
              Open {current.roleName} dashboard
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
