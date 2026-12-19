"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronRight, Plus, Search } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { InventoryItemSheet } from "@/components/back-office/inventory-item-sheet"
import { useShopApi } from "@/components/back-office/shop-api"
import { EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { AllergenPicker } from "@/components/menu/allergen-picker"
import { EntityDialog, type FieldDef } from "@/components/menu/entity-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createInventoryItem, listInventoryItems } from "@/lib/api/endpoints/back-office"
import { INVENTORY_UNIT_LABELS, INVENTORY_UNITS, type Allergen } from "@/lib/constants"
import { formatQuantity } from "@/lib/format"
import { qk } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

/**
 * The item form, shared by "add" here and "edit" in the item sheet. Stock made
 * before units were fixed may carry another unit ("box"); it stays selectable
 * for that item so editing other fields doesn't force a change.
 */
export function inventoryItemFields(currentUnit?: string): FieldDef[] {
  const units: string[] = [...INVENTORY_UNITS]
  if (currentUnit && !units.includes(currentUnit)) units.push(currentUnit)
  return [
    { name: "name", label: "Name", kind: "text", required: true, description: "Menu recipes pick stock by this name." },
    {
      name: "unit",
      label: "Counted in",
      kind: "select",
      required: true,
      options: units.map((u) => ({ value: u, label: INVENTORY_UNIT_LABELS[u as keyof typeof INVENTORY_UNIT_LABELS] ?? u })),
      description: "Recipes use the smallest unit: kg stock is used in g, litres in ml.",
    },
    { name: "lowStockThreshold", label: "Warn me when stock falls to", kind: "amount" },
    { name: "sku", label: "Barcode / SKU", kind: "text", description: "Needed for scanning expiry labels." },
    { name: "shelfLifeDays", label: "Shelf life, sealed (days)", kind: "int", min: 1 },
    { name: "shelfLifeOpenedDays", label: "Shelf life once opened (days)", kind: "int", min: 1 },
  ]
}

export const STOCK_ALLERGENS_HINT = "Dishes using this stock in their recipe show these allergens."

export const numberOrNull = (raw: string) => (raw.trim() === "" ? null : Number(raw))

export function StockTab() {
  const { shopId, call, can, key } = useShopApi()
  const queryClient = useQueryClient()
  const items = useQuery({ queryKey: key("inventory"), queryFn: () => call((t) => listInventoryItems(shopId, t)) })
  const [search, setSearch] = useState("")
  const [lowOnly, setLowOnly] = useState(false)
  const [adding, setAdding] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [allergens, setAllergens] = useState<Allergen[]>([])

  const canManage = can("manage_inventory")
  const all = items.data ?? []
  const lowCount = all.filter((i) => i.isLowStock).length
  const rows = all
    .filter((i) => (lowOnly ? i.isLowStock : true))
    .filter((i) => {
      const q = search.trim().toLowerCase()
      return !q || i.name.toLowerCase().includes(q) || (i.sku ?? "").toLowerCase().includes(q)
    })
    .sort((a, b) => Number(b.isLowStock) - Number(a.isLowStock) || a.name.localeCompare(b.name))
  const selected = all.find((i) => i.id === selectedId) ?? null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search stock"
            placeholder="Search by name or barcode"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={lowOnly ? "default" : "outline"}
            aria-pressed={lowOnly}
            onClick={() => setLowOnly((v) => !v)}
          >
            Low stock{lowCount > 0 ? ` (${lowCount})` : ""}
          </Button>
          {canManage && (
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add item
            </Button>
          )}
        </div>
      </div>

      {items.isPending && <LoadingRows rows={4} />}
      {items.isError && <ErrorState error={items.error} onRetry={() => items.refetch()} />}
      {items.data && all.length === 0 && (
        <EmptyState
          title="No stock items yet"
          description="Add what you buy in — chicken, milk, cups. Menu recipes then pick from this list, and every sale takes its recipe amount out of stock."
        />
      )}
      {items.data && all.length > 0 && rows.length === 0 && (
        <EmptyState title={lowOnly ? "Nothing is low on stock" : "No items match"} />
      )}

      {rows.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="flex min-h-14 w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {item.name}
                    {item.isLowStock && <Badge variant="destructive">Low</Badge>}
                  </span>
                  {item.sku && <span className="text-sm text-muted-foreground">{item.sku}</span>}
                </span>
                <span className={cn("text-right tabular-nums", item.quantityOnHand < 0 && "text-destructive")}>
                  {formatQuantity(item.quantityOnHand, item.unit)}
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && <InventoryItemSheet item={selected} onClose={() => setSelectedId(null)} />}

      <EntityDialog
        open={adding}
        title="Add a stock item"
        submitLabel="Add item"
        fields={[
          ...inventoryItemFields().slice(0, 2),
          { name: "quantityOnHand", label: "In stock now", kind: "amount" },
          ...inventoryItemFields().slice(2),
        ]}
        initial={{ name: "", unit: "kg", quantityOnHand: "", lowStockThreshold: "", sku: "", shelfLifeDays: "", shelfLifeOpenedDays: "" }}
        extra={<AllergenPicker value={allergens} onChange={setAllergens} description={STOCK_ALLERGENS_HINT} />}
        onClose={() => {
          setAdding(false)
          setAllergens([])
        }}
        onSubmit={async (v) => {
          const created = await call((t) =>
            createInventoryItem(
              shopId,
              {
                name: v.name.trim(),
                unit: v.unit,
                allergens,
                ...(v.quantityOnHand.trim() ? { quantityOnHand: Number(v.quantityOnHand) } : {}),
                ...(v.lowStockThreshold.trim() ? { lowStockThreshold: Number(v.lowStockThreshold) } : {}),
                ...(v.sku.trim() ? { sku: v.sku.trim() } : {}),
                ...(v.shelfLifeDays.trim() ? { shelfLifeDays: Number(v.shelfLifeDays) } : {}),
                ...(v.shelfLifeOpenedDays.trim() ? { shelfLifeOpenedDays: Number(v.shelfLifeOpenedDays) } : {}),
              },
              t
            )
          )
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: key("inventory") }),
            queryClient.invalidateQueries({ queryKey: qk.ingredients }),
          ])
          toast.success(`${created.name} added`)
          setSelectedId(created.id)
        }}
      />
    </div>
  )
}
