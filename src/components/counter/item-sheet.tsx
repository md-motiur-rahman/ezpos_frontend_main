"use client"

import { Check, Minus, Plus } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { ResolvedMenuItem } from "@/lib/api/types"
import { lineKey, selectionProblems, unitPriceFor, type CartLine } from "@/lib/cart"
import { ALLERGEN_LABELS } from "@/lib/constants"
import { formatDelta, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

function Choice({
  selected,
  disabled,
  onClick,
  label,
  detail,
}: {
  selected: boolean
  disabled?: boolean
  onClick: () => void
  label: string
  detail: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex min-h-14 items-center justify-between gap-3 rounded-xl border px-4 text-left transition-colors disabled:opacity-40",
        selected ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
      )}
    >
      <span className="flex items-center gap-2 font-medium">
        {selected && <Check className="size-4" />}
        {label}
      </span>
      <span className={cn("shrink-0 text-sm whitespace-nowrap tabular-nums", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>
        {detail}
      </span>
    </button>
  )
}

function ItemChooser({ item, onAdd }: { item: ResolvedMenuItem; onAdd: (line: CartLine) => void }) {
  const enabledVariants = item.variants.filter((v) => v.isEnabled)
  const [variantId, setVariantId] = useState<string | null>(enabledVariants[0]?.id ?? null)
  const [optionIds, setOptionIds] = useState<string[]>([])
  const [quantity, setQuantity] = useState(1)

  const problems = selectionProblems(item, optionIds)
  const unitPrice = unitPriceFor(item, variantId, optionIds)

  function toggle(groupId: string, optionId: string) {
    const group = item.modifierGroups.find((g) => g.id === groupId)!
    const groupOptionIds = group.options.map((o) => o.id)
    setOptionIds((current) => {
      if (current.includes(optionId)) return current.filter((id) => id !== optionId)
      // Single-choice groups behave like radio buttons.
      if (group.maxSelections === 1) return [...current.filter((id) => !groupOptionIds.includes(id)), optionId]
      const inGroup = current.filter((id) => groupOptionIds.includes(id)).length
      return inGroup >= group.maxSelections ? current : [...current, optionId]
    })
  }

  function add() {
    const variant = enabledVariants.find((v) => v.id === variantId) ?? null
    const options = item.modifierGroups.flatMap((g) =>
      g.options.filter((o) => optionIds.includes(o.id)).map((o) => ({ id: o.id, name: o.name, price: o.price }))
    )
    onAdd({
      key: lineKey(item.id, variantId, optionIds),
      source: item.source,
      itemId: item.id,
      name: item.name,
      variantId,
      variantName: variant?.name ?? null,
      options,
      quantity,
      unitPrice,
    })
  }

  return (
    <>
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4">
        {item.allergens.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Contains: {item.allergens.map((a) => ALLERGEN_LABELS[a]).join(", ")}
          </p>
        )}

        {enabledVariants.length > 1 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">Size</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {enabledVariants.map((v) => (
                <Choice
                  key={v.id}
                  selected={variantId === v.id}
                  onClick={() => setVariantId(v.id)}
                  label={v.name}
                  detail={formatMoney(v.price)}
                />
              ))}
            </div>
          </section>
        )}

        {item.modifierGroups.map((group) => {
          const chosen = group.options.filter((o) => optionIds.includes(o.id)).length
          return (
            <section key={group.id} className="flex flex-col gap-2">
              <h3 className="flex items-baseline justify-between gap-2 font-medium">
                {group.name}
                <span className="text-sm font-normal text-muted-foreground">
                  {group.minSelections === 0
                    ? `Optional · up to ${group.maxSelections}`
                    : group.minSelections === group.maxSelections
                      ? `Required · choose ${group.minSelections}`
                      : `Required · ${group.minSelections}–${group.maxSelections}`}
                </span>
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {group.options.map((o) => {
                  const selected = optionIds.includes(o.id)
                  const full = !selected && group.maxSelections > 1 && chosen >= group.maxSelections
                  return (
                    <Choice
                      key={o.id}
                      selected={selected}
                      disabled={!o.isEnabled || full}
                      onClick={() => toggle(group.id, o.id)}
                      label={o.isEnabled ? o.name : `${o.name} (unavailable)`}
                      detail={formatDelta(o.price)}
                    />
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      <div className="flex flex-col gap-3 border-t p-4">
        {problems.length > 0 && <p className="text-sm text-muted-foreground">{problems[0]}</p>}
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-xl border">
            <Button variant="ghost" size="icon-lg" aria-label="One fewer" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
              <Minus />
            </Button>
            <span className="w-10 text-center text-lg font-semibold tabular-nums" aria-live="polite">
              {quantity}
            </span>
            <Button variant="ghost" size="icon-lg" aria-label="One more" onClick={() => setQuantity((q) => Math.min(99, q + 1))}>
              <Plus />
            </Button>
          </div>
          <Button size="lg" className="flex-1" disabled={problems.length > 0} onClick={add}>
            Add · {formatMoney((Math.round(unitPrice * 100) * quantity) / 100)}
          </Button>
        </div>
      </div>
    </>
  )
}

export function ItemSheet({
  item,
  onClose,
  onAdd,
}: {
  item: ResolvedMenuItem | null
  onClose: () => void
  onAdd: (line: CartLine) => void
}) {
  return (
    <Sheet open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="p-4">
          <SheetTitle className="text-xl">{item?.name}</SheetTitle>
          {item?.description && <SheetDescription>{item.description}</SheetDescription>}
        </SheetHeader>
        {/* Keyed by item so every opening starts fresh. */}
        {item && (
          <ItemChooser
            key={item.id}
            item={item}
            onAdd={(line) => {
              onAdd(line)
              onClose()
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
