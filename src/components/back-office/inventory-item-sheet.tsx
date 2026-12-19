"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Pencil, Star, Trash2, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { inventoryItemFields, numberOrNull, STOCK_ALLERGENS_HINT } from "@/components/back-office/stock-tab"
import { ConfirmDialog, SelectField, Spinner } from "@/components/common"
import { AllergenList, AllergenPicker } from "@/components/menu/allergen-picker"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  addStock,
  deleteInventoryItem,
  linkItemSupplier,
  listItemSuppliers,
  listSuppliers,
  setDefaultItemSupplier,
  unlinkItemSupplier,
  updateInventoryItem,
} from "@/lib/api/endpoints/back-office"
import { friendlyError } from "@/lib/api/errors"
import type { InventoryItem } from "@/lib/api/types"
import type { Allergen } from "@/lib/constants"
import { buildPatch } from "@/lib/forms"
import { formatQuantity } from "@/lib/format"
import { qk } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

const positive = (raw: string) => /^\d+(\.\d+)?$/.test(raw.trim()) && Number(raw) > 0

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function AddStock({ item }: { item: InventoryItem }) {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState("")
  const [pending, setPending] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!positive(amount)) return
    setPending(true)
    try {
      const next = await call((t) => addStock(shopId, item.id, Number(amount), t))
      await queryClient.invalidateQueries({ queryKey: key("inventory") })
      toast.success(`Added ${formatQuantity(Number(amount), item.unit)} — now ${formatQuantity(next.quantityOnHand, item.unit)}`)
      setAmount("")
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setPending(false)
    }
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        aria-label={`Amount of ${item.name} to add`}
        placeholder={`Amount in ${item.unit}`}
        value={amount}
        inputMode="decimal"
        onChange={(e) => setAmount(e.target.value)}
      />
      <Button type="submit" disabled={!positive(amount) || pending}>
        {pending && <Spinner />}
        Add stock
      </Button>
    </form>
  )
}

function SuppliersSection({ item, canManage }: { item: InventoryItem; canManage: boolean }) {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  const linked = useQuery({
    queryKey: key("inventory", item.id, "suppliers"),
    queryFn: () => call((t) => listItemSuppliers(shopId, item.id, t)),
  })
  const suppliers = useQuery({ queryKey: key("suppliers"), queryFn: () => call((t) => listSuppliers(shopId, t)) })
  const [choice, setChoice] = useState("")
  const unlinked = (suppliers.data ?? []).filter((s) => !linked.data?.some((l) => l.id === s.id))

  async function act(fn: (token: string | undefined) => Promise<unknown>, done: string) {
    try {
      await call(fn)
      await queryClient.invalidateQueries({ queryKey: key("inventory", item.id, "suppliers") })
      toast.success(done)
    } catch (err) {
      toast.error(friendlyError(err))
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">Suppliers</h3>
      {linked.data?.length === 0 && <p className="text-sm text-muted-foreground">No supplier linked yet.</p>}
      {linked.data && linked.data.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {linked.data.map((s) => (
            <li key={s.id} className="flex min-h-12 items-center gap-2 px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <span className="font-medium">{s.name}</span>
                {s.isDefault && <Badge variant="secondary">Default</Badge>}
              </span>
              {canManage && !s.isDefault && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Make ${s.name} the default supplier`}
                  onClick={() => act((t) => setDefaultItemSupplier(shopId, item.id, s.id, t), `${s.name} is now the default`)}
                >
                  <Star />
                </Button>
              )}
              {canManage && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${s.name}`}
                  onClick={() => act((t) => unlinkItemSupplier(shopId, item.id, s.id, t), `${s.name} removed`)}
                >
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && unlinked.length > 0 && (
        <div className="flex gap-2">
          <div className="flex-1">
            <SelectField
              value={choice}
              onChange={setChoice}
              placeholder="Choose a supplier"
              options={unlinked.map((s) => ({ value: s.id, label: s.name }))}
            />
          </div>
          <Button
            variant="outline"
            disabled={!choice}
            onClick={() => {
              const isDefault = (linked.data ?? []).length === 0
              void act((t) => linkItemSupplier(shopId, item.id, choice, isDefault, t), "Supplier linked")
              setChoice("")
            }}
          >
            Link
          </Button>
        </div>
      )}
      {canManage && suppliers.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">Add suppliers in the Suppliers tab to link them here.</p>
      )}
    </section>
  )
}

export function InventoryItemSheet({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const { shopId, call, can, key } = useShopApi()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [counting, setCounting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [allergens, setAllergens] = useState<Allergen[]>([])
  const canManage = can("manage_inventory")
  // Stock names and units are what menu recipes pick from.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: key("inventory") }),
      queryClient.invalidateQueries({ queryKey: qk.ingredients }),
    ])

  const initial = {
    name: item.name,
    unit: item.unit,
    lowStockThreshold: item.lowStockThreshold === null ? "" : String(item.lowStockThreshold),
    sku: item.sku ?? "",
    shelfLifeDays: item.shelfLifeDays === null ? "" : String(item.shelfLifeDays),
    shelfLifeOpenedDays: item.shelfLifeOpenedDays === null ? "" : String(item.shelfLifeOpenedDays),
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="text-xl">{item.name}</SheetTitle>
          <SheetDescription>Counted in {item.unit}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-6">
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-sm text-muted-foreground">In stock</span>
              <span className={cn("text-3xl font-semibold tabular-nums", item.quantityOnHand < 0 && "text-destructive")}>
                {formatQuantity(item.quantityOnHand, item.unit)}
              </span>
            </div>
            {item.isLowStock && <Badge variant="destructive">Low stock</Badge>}
          </div>
          {item.quantityOnHand < 0 && (
            <p className="text-sm text-muted-foreground">
              Below zero: sales used more than was recorded. Do a stock count to correct it.
            </p>
          )}

          {canManage && (
            <div className="flex flex-col gap-2">
              <AddStock item={item} />
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => setCounting(true)}>
                  Stock count
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setAllergens(item.allergens)
                    setEditing(true)
                  }}
                >
                  <Pencil /> Edit
                </Button>
                <Button variant="outline" onClick={() => setDeleting(true)}>
                  <Trash2 /> Delete
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Fact label="Low-stock warning at" value={item.lowStockThreshold === null ? "Off" : formatQuantity(item.lowStockThreshold, item.unit)} />
            <Fact label="Barcode / SKU" value={item.sku ?? "—"} />
            <Fact label="Shelf life, sealed" value={item.shelfLifeDays === null ? "—" : `${item.shelfLifeDays} days`} />
            <Fact label="Once opened" value={item.shelfLifeOpenedDays === null ? "—" : `${item.shelfLifeOpenedDays} days`} />
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">Allergens</h3>
            <AllergenList allergens={item.allergens} />
            <p className="text-sm text-muted-foreground">{STOCK_ALLERGENS_HINT}</p>
          </section>

          <SuppliersSection item={item} canManage={canManage} />
        </div>

        <EntityDialog
          open={editing}
          title={`Edit ${item.name}`}
          submitLabel="Save"
          fields={inventoryItemFields(item.unit)}
          initial={initial}
          extra={<AllergenPicker value={allergens} onChange={setAllergens} description={STOCK_ALLERGENS_HINT} />}
          onClose={() => setEditing(false)}
          onSubmit={async (v) => {
            const patch = buildPatch(
              {
                name: initial.name,
                unit: initial.unit,
                lowStockThreshold: item.lowStockThreshold,
                sku: item.sku,
                shelfLifeDays: item.shelfLifeDays,
                shelfLifeOpenedDays: item.shelfLifeOpenedDays,
              },
              {
                name: v.name,
                unit: v.unit,
                lowStockThreshold: numberOrNull(v.lowStockThreshold),
                sku: v.sku.trim() || null,
                shelfLifeDays: numberOrNull(v.shelfLifeDays),
                shelfLifeOpenedDays: numberOrNull(v.shelfLifeOpenedDays),
              },
              { nullable: ["lowStockThreshold", "sku", "shelfLifeDays", "shelfLifeOpenedDays"] }
            ) as Record<string, unknown>
            if ([...allergens].sort().join() !== [...item.allergens].sort().join()) patch.allergens = allergens
            if (Object.keys(patch).length > 0) {
              await call((t) => updateInventoryItem(shopId, item.id, patch as never, t))
              await refresh()
            }
            toast.success("Saved")
          }}
        />

        <EntityDialog
          open={counting}
          title="Stock count"
          description={`Enter what you actually counted. It replaces the ${formatQuantity(item.quantityOnHand, item.unit)} on record.`}
          submitLabel="Save count"
          fields={[{ name: "quantityOnHand", label: `Counted (${item.unit})`, kind: "amount", required: true }]}
          initial={{ quantityOnHand: "" }}
          onClose={() => setCounting(false)}
          onSubmit={async (v) => {
            await call((t) => updateInventoryItem(shopId, item.id, { quantityOnHand: Number(v.quantityOnHand) }, t))
            await refresh()
            toast.success("Stock count saved")
          }}
        />

        <ConfirmDialog
          open={deleting}
          onOpenChange={setDeleting}
          title={`Delete ${item.name}?`}
          description="It disappears from stock lists. Past purchases and wastage records keep it."
          confirmLabel="Delete"
          destructive
          onConfirm={async () => {
            await call((t) => deleteInventoryItem(shopId, item.id, t))
            onClose()
            await refresh()
            toast.success(`${item.name} deleted`)
          }}
        />
      </SheetContent>
    </Sheet>
  )
}
