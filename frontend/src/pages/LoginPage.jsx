import { useEffect, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  Presentation,
  ShieldCheck,
  User,
} from "lucide-react"
import DemoLayout from "./DemoLayout"
import { api } from "@/lib/api"
import { getHomeRouteForRole, useAuth } from "@/lib/auth"

const DEMO_ACCOUNTS = [
  {
    role: "student",
    label: "Student",
    name: "Aarav Sharma",
    identifier: "aarav.sharma@student.univ.edu",
    password: "Student@123",
    description: "Learning dashboard, quizzes, study groups, and progress.",
    icon: GraduationCap,
  },
  {
    role: "teacher",
    label: "Teacher",
    name: "Dr. Meera Iyer",
    identifier: "m.iyer@faculty.univ.edu",
    password: "Teacher@123",
    description: "Teaching dashboard, session requests, and student tools.",
    icon: Presentation,
  },
  {
    role: "admin",
    label: "Admin",
    name: "Rohan Verma",
    identifier: "r.verma@admin.univ.edu",
    password: "Admin@123",
    description: "Platform overview, user management, and moderation.",
    icon: ShieldCheck,
  },
]

export default function LoginPage({ initialMode = "login" }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isCheckingSession, user, login, register, loginWithGoogle } = useAuth()
  const googleButtonRef = useRef(null)
  const [googleClientId, setGoogleClientId] = useState(null)

  const [mode, setMode] = useState(initialMode)
  const [selectedRole, setSelectedRole] = useState("student")
  const [showRoleChooser, setShowRoleChooser] = useState(initialMode === "login")
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const [loginForm, setLoginForm] = useState({
    identifier: "",
    password: "",
    rememberMe: true,
  })

  const [registerForm, setRegisterForm] = useState({
    name: "",
    email: "",
    department: "",
    role: "student",
    password: "",
    confirmPassword: "",
  })

  useEffect(() => {
    setMode(initialMode)
    setShowRoleChooser(initialMode === "login")
    setError("")
  }, [initialMode])

  useEffect(() => {
    if (!isCheckingSession && isAuthenticated && user) {
      const target = location.state?.from || getHomeRouteForRole(user.role)
      navigate(target, { replace: true })
    }
  }, [isAuthenticated, isCheckingSession, user, navigate, location.state])

  useEffect(() => {
    let active = true
    api.auth
      .getConfig()
      .then((res) => {
        if (active && res?.data?.googleClientId) {
          setGoogleClientId(res.data.googleClientId)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return undefined

    let cancelled = false
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response?.credential) return
          setError("")
          setIsSubmitting(true)
          try {
            const signedInUser = await loginWithGoogle(response.credential, true)
            navigate(getHomeRouteForRole(signedInUser.role), { replace: true })
          } catch (err) {
            setError(err instanceof Error ? err.message : "Google Sign-In failed.")
          } finally {
            setIsSubmitting(false)
          }
        },
      })
      googleButtonRef.current.innerHTML = ""
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: "outline",
        size: "large",
        width: 340,
        text: "continue_with",
      })
    }

    if (window.google?.accounts?.id) {
      renderGoogleButton()
    } else {
      const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]')
      const script = existingScript || document.createElement("script")
      if (!existingScript) {
        script.src = "https://accounts.google.com/gsi/client"
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener("load", renderGoogleButton)
      return () => {
        cancelled = true
        script.removeEventListener("load", renderGoogleButton)
      }
    }

    return () => {
      cancelled = true
    }
  }, [googleClientId, loginWithGoogle, navigate, mode])

  const handleLoginSubmit = async (e) => {
    e.preventDefault()
    setError("")

    if (!loginForm.identifier.trim() || !loginForm.password) {
      setError("Please enter your email or user ID and password.")
      return
    }

    setIsSubmitting(true)
    try {
      const loggedInUser = await login({
        identifier: loginForm.identifier.trim(),
        password: loginForm.password,
        rememberMe: loginForm.rememberMe,
      })
      const target = location.state?.from || getHomeRouteForRole(loggedInUser.role)
      navigate(target, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDemoLogin = async (account) => {
    setError("")
    setLoginForm({
      identifier: account.identifier,
      password: account.password,
      rememberMe: true,
    })
    setIsSubmitting(true)
    try {
      const loggedInUser = await login({
        identifier: account.identifier,
        password: account.password,
        role: account.role,
        rememberMe: true,
      })
      navigate(getHomeRouteForRole(loggedInUser.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSelectedRoleRegister = () => {
    setError("")
    if (selectedRole === "admin") {
      setError("Admin accounts cannot be self-registered. Please contact your administrator.")
      return
    }

    setRegisterForm((current) => ({ ...current, role: selectedRole }))
    setMode("register")
    setShowRoleChooser(false)
  }

  const handleRegisterSubmit = async (e) => {
    e.preventDefault()
    setError("")

    if (!registerForm.name.trim() || !registerForm.email.trim() || !registerForm.password) {
      setError("Please complete all required registration fields.")
      return
    }

    if (registerForm.password.length < 6) {
      setError("Password must be at least 6 characters.")
      return
    }

    if (registerForm.password !== registerForm.confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setIsSubmitting(true)
    try {
      const createdUser = await register({
        name: registerForm.name.trim(),
        email: registerForm.email.trim(),
        password: registerForm.password,
        role: registerForm.role,
        department: registerForm.department.trim(),
        rememberMe: true,
      })
      navigate(getHomeRouteForRole(createdUser.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <DemoLayout>
      {showRoleChooser ? (
        <section className="w-full max-w-[820px] rounded-[28px] border border-white/70 bg-white px-6 py-8 text-slate-950 shadow-2xl shadow-sky-950/30 sm:px-10 sm:py-10">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-bold uppercase tracking-wide text-blue-700">
              CampusHub Demo
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Choose your dashboard
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Select a role, then continue. No credentials or account setup are required.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </div>
          )}

          <div
            role="radiogroup"
            aria-label="Choose a dashboard role"
            className="mt-7 grid gap-3 sm:grid-cols-3"
          >
            {DEMO_ACCOUNTS.map((account) => {
              const Icon = account.icon
              const selected = selectedRole === account.role

              return (
                <button
                  key={account.role}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isSubmitting}
                  onClick={() => {
                    setSelectedRole(account.role)
                    setError("")
                  }}
                  className={`flex min-h-[214px] cursor-pointer flex-col items-start rounded-[22px] border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? "border-blue-500 bg-blue-50 shadow-lg shadow-blue-900/10"
                      : "border-sky-100 bg-sky-50/70 hover:border-sky-300 hover:bg-sky-50"
                  }`}
                >
                  <span className="brand-gradient flex size-12 items-center justify-center rounded-2xl text-white shadow-md shadow-blue-900/20">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="mt-4 text-lg font-bold">{account.label}</span>
                  <span className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {account.description}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                const account = DEMO_ACCOUNTS.find((item) => item.role === selectedRole)
                if (account) handleDemoLogin(account)
              }}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 text-sm font-semibold text-white shadow-md shadow-blue-900/20 transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Login as {DEMO_ACCOUNTS.find((item) => item.role === selectedRole)?.label}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSelectedRoleRegister}
              className="inline-flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-sky-200 bg-white px-6 text-sm font-semibold text-slate-900 transition-colors hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Register as {DEMO_ACCOUNTS.find((item) => item.role === selectedRole)?.label}
            </button>
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">
            Demo accounts are preloaded; no account setup is needed.{" "}
            <button
              type="button"
              onClick={() => {
                setMode("login")
                setShowRoleChooser(false)
                setError("")
              }}
              className="cursor-pointer font-semibold text-blue-700 underline-offset-4 hover:underline"
            >
              Use email and password
            </button>
          </p>
        </section>
      ) : (
      <section className="w-full max-w-4xl rounded-3xl border border-border/70 bg-card p-6 text-card-foreground shadow-2xl shadow-sky-950/30 sm:p-9">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            {initialMode === "login" && (
              <button
                type="button"
                onClick={() => {
                  setMode("login")
                  setShowRoleChooser(true)
                  setError("")
                }}
                className="mb-4 cursor-pointer text-xs font-semibold text-primary hover:underline"
              >
                ← Choose a demo dashboard
              </button>
            )}
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  CampusHub Account
                </span>
                <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  {mode === "login" ? "Sign in to your portal" : "Create your account"}
                </h1>
              </div>

              <div className="inline-flex rounded-xl border border-border bg-muted/50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login")
                    setError("")
                  }}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mode === "login"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register")
                    setError("")
                  }}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mode === "register"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
              >
                {error}
              </div>
            )}

            {mode === "login" ? (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-identifier" className="text-xs font-semibold text-foreground">
                    Email or User ID
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground" />
                    <input
                      id="login-identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="e.g. aarav.sharma@student.univ.edu or STU-2026-0842"
                      value={loginForm.identifier}
                      onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                      className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-4 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="text-xs font-semibold text-foreground">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted-foreground" />
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-11 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3.5 top-3 text-muted-foreground transition-colors hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex cursor-pointer items-center gap-2 select-none">
                    <input
                      type="checkbox"
                      checked={loginForm.rememberMe}
                      onChange={(e) => setLoginForm({ ...loginForm, rememberMe: e.target.checked })}
                      className="size-4 rounded border-border accent-primary"
                    />
                    <span className="text-xs font-medium text-muted-foreground">Keep me signed in</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign in
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "student", label: "Student", icon: GraduationCap },
                    { id: "teacher", label: "Teacher", icon: Presentation },
                  ].map((option) => {
                    const Icon = option.icon
                    const active = registerForm.role === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setRegisterForm({ ...registerForm, role: option.id })}
                        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Icon className="size-4" />
                        {option.label}
                      </button>
                    )
                  })}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="reg-name" className="text-xs font-semibold text-foreground">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                      <input
                        id="reg-name"
                        type="text"
                        placeholder="Aarav Sharma"
                        value={registerForm.name}
                        onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                        className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="reg-dept" className="text-xs font-semibold text-foreground">
                      Department / Program
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                      <input
                        id="reg-dept"
                        type="text"
                        placeholder={registerForm.role === "teacher" ? "Dept. of Computer Science" : "B.Tech CSE · Sem 5"}
                        value={registerForm.department}
                        onChange={(e) => setRegisterForm({ ...registerForm, department: e.target.value })}
                        className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-email" className="text-xs font-semibold text-foreground">
                    University Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@univ.edu"
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="reg-password" className="text-xs font-semibold text-foreground">
                      Password
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Min 6 characters"
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="reg-confirm" className="text-xs font-semibold text-foreground">
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Repeat password"
                      value={registerForm.confirmPassword}
                      onChange={(e) => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                      className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    <>
                      Create {registerForm.role} account
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {googleClientId && (
              <div className="mt-5">
                <div className="relative mb-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-card px-3 text-muted-foreground">or continue with</span>
                  </div>
                </div>
                <div ref={googleButtonRef} className="flex justify-center" />
              </div>
            )}
          </div>

          {/* Quick Demo Accounts Panel */}
          <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-muted/30 p-5">
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Quick Demo Sign-In
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Click any role below to sign in with its seeded backend credentials, or enter them manually.
              </p>

              <div className="mt-4 space-y-2.5">
                {DEMO_ACCOUNTS.map((account) => {
                  const Icon = account.icon
                  return (
                    <button
                      key={account.role}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleDemoLogin(account)}
                      className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-all hover:border-primary/50 hover:bg-primary/5 disabled:opacity-60"
                    >
                      <span className="brand-gradient flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground">{account.label}</span>
                          <span className="text-[11px] font-semibold text-primary group-hover:underline">
                            Sign in →
                          </span>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">{account.identifier}</p>
                        <p className="text-[11px] text-muted-foreground/80">Password: {account.password}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground">
              Sessions are verified via signed bearer tokens on the backend API and invalidated immediately on logout.
            </p>
          </div>
        </div>
      </section>
      )}
    </DemoLayout>
  )
}
