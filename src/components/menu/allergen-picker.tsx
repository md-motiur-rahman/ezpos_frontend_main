"use client"

import { Check } from "lucide-react"

import { ALLERGEN_LABELS, ALLERGENS, type Allergen } from "@/lib/constants"
import { cn } from "@/lib/utils"

/** The UK's 14 allergens as big tap-to-toggle chips — easier than a dropdown on a tablet. */
export function AllergenPicker({
  value,
  onChange,
  label = "Allergens",
  description,
}: {
  value: Allergen[]
  onChange: (next: Allergen[]) => void
  label?: string
  description?: string
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      <div className="flex flex-wrap gap-2">
        {ALLERGENS.map((allergen) => {
          const on = value.includes(allergen)
          return (
            <button
              key={allergen}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((a) => a !== allergen) : [...value, allergen])}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors",
                on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
              )}
            >
              {on && <Check className="size-4" />}
              {ALLERGEN_LABELS[allergen]}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function AllergenList({ allergens }: { allergens: Allergen[] }) {
  if (allergens.length === 0) return <span className="text-sm text-muted-foreground">No allergens</span>
  return (
    <span className="text-sm text-muted-foreground">{allergens.map((a) => ALLERGEN_LABELS[a]).join(", ")}</span>
  )
}
