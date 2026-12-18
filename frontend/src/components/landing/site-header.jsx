import { useState } from "react"
import Link from "next/link"
import { useNavigate } from "react-router-dom"
import { Menu, X, GraduationCap, LogOut } from "lucide-react"
import { getHomeRouteForRole, useAuth } from "@/lib/auth"

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "Agentic AI", href: "#agents" },
  { label: "For Everyone", href: "#roles" },
  { label: "Analytics", href: "#analytics" },
]

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const dashboardHref = getHomeRouteForRole(user?.role)

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    navigate("/login")
  }

  return (
    <header className="sticky top-0 z-50 border-b border-primary/10 bg-background/85 shadow-sm shadow-primary/5 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="brand-gradient flex size-9 items-center justify-center rounded-xl text-white shadow-md shadow-primary/20 transition-transform hover:rotate-[-6deg] hover:scale-105">
            <GraduationCap className="size-5" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-foreground">
            CampusHub <span className="text-primary">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {isAuthenticated ? (
          <div className="hidden items-center gap-2 md:inline-flex">
            <Link
              href={dashboardHref}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-lg"
            >
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="size-4" />
              Logout
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="hidden h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-lg md:inline-flex"
          >
            Login
          </Link>
        )}

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md p-2 text-foreground md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border/80 bg-background/95 shadow-lg shadow-primary/5 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1 px-4 py-4" aria-label="Mobile">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
              >
                {link.label}
              </a>
            ))}
            {isAuthenticated ? (
              <div className="mt-2 flex flex-col gap-2">
                <Link
                  href={dashboardHref}
                  onClick={() => setOpen(false)}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut className="size-4" />
                  Logout
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90"
              >
                Login
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  )
}
