import Link from "next/link"
import { GraduationCap } from "lucide-react"

export default function DemoLayout({ children }) {
  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-[#061C3A] text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#092B54] via-[#0B3154] to-[#063B49]" />
      <div className="pointer-events-none absolute -left-32 -top-32 size-[500px] rounded-full bg-sky-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 size-[500px] rounded-full bg-teal-400/20 blur-[120px]" />

      {/* Top Header Navigation */}
      <header className="relative z-20 flex items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/" className="inline-flex items-center gap-3 group">
          <span className="flex size-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white shadow-inner backdrop-blur-md transition-transform group-hover:scale-105">
            <GraduationCap className="size-6 text-white" />
          </span>
          <span className="font-display text-2xl font-bold tracking-tight text-white">
            Campus<span className="text-teal-200">Hub</span>
          </span>
        </Link>
      </header>


      {/* Centered Modal / Content Container */}
      <main className="relative z-20 my-auto flex w-full items-center justify-center px-4 py-8 sm:px-6">
        {children}
      </main>

      {/* Page Footer */}
      <footer className="relative z-20 py-4 text-center text-xs text-sky-100/65">
        © {new Date().getFullYear()} CampusHub Inc. All rights reserved.
      </footer>
    </div>
  )
}

