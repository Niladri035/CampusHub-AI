import { ArrowRight, GraduationCap } from "lucide-react"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"

const footerCols = [
  {
    title: "Product",
    links: ["Knowledge Base", "AI Quizzes", "Agentic AI", "Analytics"],
  },
  {
    title: "For",
    links: ["Students", "Teachers", "Admins", "Departments"],
  },
  {
    title: "Company",
    links: ["About", "Careers", "Blog", "Contact"],
  },
  {
    title: "Legal",
    links: ["Privacy", "Terms", "Security", "Status"],
  },
]

export function CtaFooter() {
  return (
    <>
      <section className="bg-background">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="brand-gradient relative overflow-hidden rounded-3xl px-6 py-16 text-center text-white shadow-2xl shadow-primary/20 sm:px-16">
            <div
              aria-hidden="true"
              className="hero-grid pointer-events-none absolute inset-0 opacity-[0.1]"
            />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Ready to give your campus an AI brain?
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-white/85 text-pretty">
                Upload your first notes and start solving doubts in minutes.
                Free for students, powerful for institutions.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link
                  href="/login"
                  className={buttonVariants({
                    size: "lg",
                    variant: "secondary",
                    className: "group h-11 rounded-xl px-5 shadow-lg shadow-slate-950/15 transition-transform hover:-translate-y-0.5",
                  })}
                >
                  Choose your dashboard
                  <ArrowRight
                    className="ml-1 size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <a
                  href="#roles"
                  className={buttonVariants({
                    size: "lg",
                    variant: "outline",
                    className: "h-11 rounded-xl border-white/40 bg-white/10 px-5 text-white backdrop-blur-sm hover:bg-white/20 hover:text-white",
                  })}
                >
                  Explore roles
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer id="footer" className="border-t border-border bg-secondary/35">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-5">
            <div className="lg:col-span-1">
              <Link href="/" className="flex items-center gap-2">
                <span className="brand-gradient flex size-9 items-center justify-center rounded-xl text-white shadow-sm shadow-primary/20">
                  <GraduationCap className="size-5" aria-hidden="true" />
                </span>
                <span className="font-display text-lg font-bold tracking-tight">
                  CampusHub <span className="text-primary">AI</span>
                </span>
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
                The AI-powered learning platform that turns campus knowledge
                into answers.
              </p>
            </div>

            {footerCols.map((col) => (
              <div key={col.title}>
                <h3 className="text-sm font-semibold text-foreground">
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-3">
                  {col.links.map((link) => (
                    <li key={link}>
                      <a
                        href="#"
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} CampusHub AI. All rights reserved.
            </p>
            <p className="text-sm text-muted-foreground">
              Built for students, teachers, and admins.
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}
