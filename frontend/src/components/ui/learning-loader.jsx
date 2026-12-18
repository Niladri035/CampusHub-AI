import { BookOpen } from "lucide-react"
import { cn } from "@/lib/utils"

export function LearningLoader({ label = "Getting your study space ready...", className }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center gap-2.5 text-sm text-muted-foreground", className)}
    >
      <span className="learning-loader-icon flex size-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-primary">
        <BookOpen className="size-4" aria-hidden="true" />
      </span>
      <span>{label}</span>
    </span>
  )
}
