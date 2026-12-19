"use client"

import { ArrowLeft } from "lucide-react"
import { useState } from "react"

import { CategoryIcon } from "@/components/menu/category-icon"
import { Button } from "@/components/ui/button"
import type { ResolvedMenuItem, ShopMenuCategory } from "@/lib/api/types"
import { fromPrice, isAvailable } from "@/lib/cart"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

export function MenuBrowser({
  categories,
  items,
  onPick,
}: {
  categories: ShopMenuCategory[]
  items: ResolvedMenuItem[]
  onPick: (item: ResolvedMenuItem) => void
}) {
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const withItems = [...categories]
    .filter((c) => items.some((i) => i.categoryId === c.id))
    .sort((a, b) => a.displayOrder - b.displayOrder)

  if (withItems.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-muted-foreground">
        This shop has no menu yet. The owner builds it in the dashboard.
      </div>
    )
  }

  const category = withItems.find((c) => c.id === categoryId)

  if (!category) {
    return (
      <div className="grid grid-cols-2 gap-3 p-3 md:p-4 @lg:grid-cols-3 @3xl:grid-cols-4">
        {withItems.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategoryId(c.id)}
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border p-3 text-center transition-colors hover:bg-muted active:bg-muted"
          >
            {/* Slot for the cartoon category icons. */}
            <CategoryIcon name={c.name} className="size-14 text-2xl" />
            <span className="font-semibold">{c.name}</span>
          </button>
        ))}
      </div>
    )
  }

  const inCategory = items
    .filter((i) => i.categoryId === category.id)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))

  return (
    <div className="flex flex-col gap-3 p-3 md:p-4">
      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={() => setCategoryId(null)}>
          <ArrowLeft /> Categories
        </Button>
        <h2 className="truncate text-lg font-semibold">{category.name}</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @3xl:grid-cols-4">
        {inCategory.map((item) => {
          const available = isAvailable(item)
          return (
            <button
              key={`${item.source}-${item.id}`}
              type="button"
              disabled={!available}
              onClick={() => onPick(item)}
              className={cn(
                "flex min-h-28 flex-col justify-between gap-2 rounded-2xl border p-4 text-left transition-colors",
                available ? "hover:bg-muted active:bg-muted" : "cursor-not-allowed opacity-50"
              )}
            >
              <span className="font-semibold">{item.name}</span>
              <span className="text-sm tabular-nums text-muted-foreground">
                {available
                  ? `${item.variants.filter((v) => v.isEnabled).length > 1 ? "from " : ""}${formatMoney(fromPrice(item))}`
                  : "Unavailable"}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
