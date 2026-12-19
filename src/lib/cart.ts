import type { OrderLineInput } from "@/lib/api/endpoints/counter"
import type { ResolvedMenuItem } from "@/lib/api/types"

// The till's cart before an order exists on the server. Once the order is
// created, every money figure comes from the API — this is only the
// pre-order estimate, worked in whole pence so it can't drift (0.1 + 0.2).

export interface CartLine {
  key: string
  source: "master" | "local" // decides menuItemId vs shopMenuItemId — carried, never guessed
  itemId: string
  name: string
  variantId: string | null
  variantName: string | null
  options: { id: string; name: string; price: number }[]
  quantity: number
  /** Unit price from the resolved menu: size price (absolute) + option deltas (additive). */
  unitPrice: number
}

const toPence = (pounds: number) => Math.round(pounds * 100)

export function unitPriceFor(
  item: ResolvedMenuItem,
  variantId: string | null,
  optionIds: string[]
): number {
  const variant = variantId ? item.variants.find((v) => v.id === variantId) : null
  let pence = toPence(variant ? variant.price : item.price)
  for (const group of item.modifierGroups) {
    for (const option of group.options) {
      if (optionIds.includes(option.id)) pence += toPence(option.price)
    }
  }
  return pence / 100
}

export function lineKey(itemId: string, variantId: string | null, optionIds: string[]) {
  return [itemId, variantId ?? "-", ...[...optionIds].sort()].join("|")
}

export function lineTotal(line: CartLine) {
  return (toPence(line.unitPrice) * line.quantity) / 100
}

export function estimatedTotal(lines: CartLine[]) {
  return lines.reduce((pence, line) => pence + toPence(line.unitPrice) * line.quantity, 0) / 100
}

export function toOrderLines(lines: CartLine[]): OrderLineInput[] {
  return lines.map((line) => ({
    ...(line.source === "master" ? { menuItemId: line.itemId } : { shopMenuItemId: line.itemId }),
    ...(line.variantId ? { variantId: line.variantId } : {}),
    ...(line.options.length ? { modifierOptionIds: line.options.map((o) => o.id) } : {}),
    quantity: line.quantity,
  }))
}

/** Every attached group is checked — including ones nobody touched (0 fails a min of 1). */
export function selectionProblems(item: ResolvedMenuItem, optionIds: string[]): string[] {
  const problems: string[] = []
  for (const group of item.modifierGroups) {
    const chosen = group.options.filter((o) => optionIds.includes(o.id)).length
    if (chosen < group.minSelections) {
      problems.push(
        // Group names are free text ("Choose your milk"), so quote rather than rephrase them.
        group.minSelections === 1
          ? `Still needed: ${group.name}`
          : `Still needed: ${group.name} (at least ${group.minSelections})`
      )
    } else if (chosen > group.maxSelections) {
      problems.push(`Choose at most ${group.maxSelections} for ${group.name}`)
    }
  }
  return problems
}

/** True when tapping the item can add it straight away (no choices to make). */
export function needsChoices(item: ResolvedMenuItem) {
  return item.variants.filter((v) => v.isEnabled).length > 1 || item.modifierGroups.length > 0
}

export function isAvailable(item: ResolvedMenuItem) {
  if (!item.isEnabled) return false
  if (item.variants.length > 0 && !item.variants.some((v) => v.isEnabled)) return false
  return true
}

export function fromPrice(item: ResolvedMenuItem) {
  const enabled = item.variants.filter((v) => v.isEnabled)
  return enabled.length ? Math.min(...enabled.map((v) => v.price)) : item.price
}
