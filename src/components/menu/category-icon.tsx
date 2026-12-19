import { cn } from "@/lib/utils"

/**
 * The slot where Tamim's cartoon category icons will go. Until they arrive
 * (and until the API has somewhere to store which icon a category uses),
 * this shows the category's initial — never a stock illustration.
 */
export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const initial = name.replace(/^the\s+/i, "").trim().charAt(0).toUpperCase() || "?"
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border bg-background text-lg font-semibold",
        className
      )}
    >
      {initial}
    </span>
  )
}
