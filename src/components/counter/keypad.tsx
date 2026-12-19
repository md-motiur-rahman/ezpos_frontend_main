"use client"

import { Delete } from "lucide-react"

import { cn } from "@/lib/utils"

/** A big touch keypad: 1–9, then the given left key, 0 and backspace. */
export function Keypad({
  onDigit,
  onBackspace,
  leftKey,
  disabled,
  className,
}: {
  onDigit: (digit: string) => void
  onBackspace: () => void
  leftKey?: { label: string; onPress: () => void; ariaLabel?: string }
  disabled?: boolean
  className?: string
}) {
  const key =
    "flex h-16 items-center justify-center rounded-xl border bg-background text-2xl font-medium tabular-nums transition-colors active:bg-muted disabled:opacity-40 sm:h-[4.5rem]"
  return (
    <div className={cn("grid grid-cols-3 gap-2", className)}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button key={d} type="button" className={key} onClick={() => onDigit(d)} disabled={disabled}>
          {d}
        </button>
      ))}
      {leftKey ? (
        <button
          type="button"
          className={cn(key, "text-base")}
          onClick={leftKey.onPress}
          disabled={disabled}
          aria-label={leftKey.ariaLabel}
        >
          {leftKey.label}
        </button>
      ) : (
        <span />
      )}
      <button type="button" className={key} onClick={() => onDigit("0")} disabled={disabled}>
        0
      </button>
      <button type="button" className={key} onClick={onBackspace} disabled={disabled} aria-label="Delete">
        <Delete className="size-6" />
      </button>
    </div>
  )
}

/** Eight dots for an 8-digit code; filled as digits are entered. */
export function CodeDots({ length, filled, masked = true, value }: { length: number; filled: number; masked?: boolean; value?: string }) {
  return (
    <div className="flex justify-center gap-2" aria-live="polite" aria-label={`${filled} of ${length} digits entered`}>
      {Array.from({ length }).map((_, i) =>
        masked || !value ? (
          <span key={i} className={cn("size-4 rounded-full border-2", i < filled ? "border-primary bg-primary" : "border-input")} />
        ) : (
          <span key={i} className="flex h-10 w-7 items-center justify-center border-b-2 text-2xl font-semibold tabular-nums">
            {value[i] ?? ""}
          </span>
        )
      )}
    </div>
  )
}
