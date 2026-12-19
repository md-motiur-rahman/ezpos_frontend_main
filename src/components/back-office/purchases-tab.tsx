"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronRight, PackageCheck, Plus, Trash2, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ReceiptScanButton } from "@/components/back-office/receipt-scan"
import { useShopApi } from "@/components/back-office/shop-api"
import { ConfirmDialog, EmptyState, ErrorState, LoadingRows, SelectField, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  createPurchaseOrder,
  deletePurchaseOrder,
  getPurchaseOrder,
  listInventoryItems,
  listPurchaseOrders,
  listSuppliers,
  receiveStock,
} from "@/lib/api/endpoints/back-office"
import { friendlyError } from "@/lib/api/errors"
import type { PurchaseOrder } from "@/lib/api/types"
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/format"

const NO_SUPPLIER = "none"
const isQty = (raw: string) => /^\d+(\.\d+)?$/.test(raw.trim()) && Number(raw) > 0
const isCost = (raw: string) => raw.trim() === "" || /^\d+(\.\d+)?$/.test(raw.trim())

interface Line {
  key: number
  inventoryItemId: string
  quantity: string
  unitCost: string
}

function NewOrderForm({ onDone }: { onDone: (po: PurchaseOrder) => void }) {
  const { shopId, call, key } = useShopApi()
  const items = useQuery({ queryKey: key("inventory"), queryFn: () => call((t) => listInventoryItems(shopId, t)) })
  const suppliers = useQuery({ queryKey: key("suppliers"), queryFn: () => call((t) => listSuppliers(shopId, t)) })
  const [supplierId, setSupplierId] = useState(NO_SUPPLIER)
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<Line[]>([{ key: 1, inventoryItemId: "", quantity: "", unitCost: "" }])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sortedItems = [...(items.data ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  const update = (k: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === k ? { ...l, ...patch } : l)))
  const valid =
    lines.length > 0 && lines.every((l) => l.inventoryItemId && isQty(l.quantity) && isCost(l.unitCost))
  const duplicate = new Set(lines.map((l) => l.inventoryItemId)).size !== lines.length

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid || duplicate) return
    setPending(true)
    setError(null)
    try {
      const po = await call((t) =>
        createPurchaseOrder(
          shopId,
          {
            ...(supplierId !== NO_SUPPLIER ? { supplierId } : {}),
            ...(notes.trim() ? { notes: notes.trim() } : {}),
            items: lines.map((l) => ({
              inventoryItemId: l.inventoryItemId,
              quantity: Number(l.quantity),
              ...(l.unitCost.trim() ? { unitCost: Number(l.unitCost) } : {}),
            })),
          },
          t
        )
      )
      onDone(po)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  if (items.data?.length === 0) {
    return <p className="text-muted-foreground">Add stock items first — a purchase order lists what you&apos;re buying.</p>
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium">
        Supplier
        <SelectField
          value={supplierId}
          onChange={setSupplierId}
          options={[
            { value: NO_SUPPLIER, label: "No supplier (market, supermarket…)" },
            ...(suppliers.data ?? []).map((s) => ({ value: s.id, label: s.name })),
          ]}
        />
      </label>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">What you&apos;re ordering</legend>
        {lines.map((line, index) => {
          const item = items.data?.find((i) => i.id === line.inventoryItemId)
          return (
            <div key={line.key} className="flex flex-col gap-2 rounded-xl border p-3">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <SelectField
                    value={line.inventoryItemId}
                    onChange={(v) => update(line.key, { inventoryItemId: v })}
                    placeholder={`Item ${index + 1}`}
                    options={sortedItems.map((i) => ({ value: i.id, label: i.name }))}
                  />
                </div>
                {lines.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove line"
                    onClick={() => setLines((ls) => ls.filter((l) => l.key !== line.key))}
                  >
                    <X />
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  aria-label="Quantity"
                  placeholder={item ? `Quantity (${item.unit})` : "Quantity"}
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(e) => update(line.key, { quantity: e.target.value })}
                />
                <Input
                  aria-label="Cost per unit"
                  placeholder={item ? `£ per ${item.unit} (optional)` : "£ per unit (optional)"}
                  inputMode="decimal"
                  value={line.unitCost}
                  onChange={(e) => update(line.key, { unitCost: e.target.value })}
                />
              </div>
            </div>
          )
        })}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setLines((ls) => [...ls, { key: Math.max(...ls.map((l) => l.key)) + 1, inventoryItemId: "", quantity: "", unitCost: "" }])
          }
        >
          <Plus /> Add another item
        </Button>
      </fieldset>

      <label className="flex flex-col gap-2 text-sm font-medium">
        Notes (optional)
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery day, reference…" />
      </label>

      {duplicate && <p className="text-sm text-destructive">Each item can appear once — combine the quantities.</p>}
      <FormError message={error} />
      <p className="text-sm text-muted-foreground">Placing an order doesn&apos;t change stock. Stock goes up when you receive it.</p>
      <Button type="submit" size="lg" disabled={!valid || duplicate || pending}>
        {pending && <Spinner />}
        Save purchase order
      </Button>
    </form>
  )
}

function ReceiveForm({ po, onDone }: { po: PurchaseOrder; onDone: () => void }) {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  // Start each line at what's still outstanding.
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(po.items.map((l) => [l.id, String(Math.max(0, l.orderedQuantity - l.receivedQuantity))]))
  )
  const [notes, setNotes] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const filled = po.items.filter((l) => (qty[l.id] ?? "").trim() !== "" && Number(qty[l.id]) !== 0)
  const valid = filled.length > 0 && filled.every((l) => isQty(qty[l.id]))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid) return
    setPending(true)
    setError(null)
    try {
      await call((t) =>
        receiveStock(
          shopId,
          po.id,
          {
            ...(notes.trim() ? { notes: notes.trim() } : {}),
            items: filled.map((l) => ({ purchaseOrderItemId: l.id, quantityReceived: Number(qty[l.id]) })),
          },
          t
        )
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key("purchase-orders") }),
        queryClient.invalidateQueries({ queryKey: key("inventory") }),
      ])
      toast.success("Delivery received — stock updated")
      onDone()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {po.items.map((l) => (
        <label key={l.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0">
            <span className="font-medium">{l.itemName}</span>
            <span className="block text-muted-foreground">
              Ordered {formatQuantity(l.orderedQuantity, l.unit)} · received {formatQuantity(l.receivedQuantity, l.unit)}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <Input
              aria-label={`${l.itemName} received now`}
              value={qty[l.id] ?? ""}
              inputMode="decimal"
              onChange={(e) => setQty((q) => ({ ...q, [l.id]: e.target.value }))}
              className="w-24 text-right tabular-nums"
            />
            <span className="w-10 text-muted-foreground">{l.unit}</span>
          </span>
        </label>
      ))}
      <Input aria-label="Delivery notes" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <FormError message={error} />
      <p className="text-sm text-muted-foreground">Leave a line at 0 if it didn&apos;t arrive. Receiving adds to stock.</p>
      <Button type="submit" size="lg" disabled={!valid || pending}>
        {pending && <Spinner />}
        <PackageCheck /> Receive into stock
      </Button>
    </form>
  )
}

function OrderSheet({ poId, onClose }: { poId: string; onClose: () => void }) {
  const { shopId, call, can, key } = useShopApi()
  const queryClient = useQueryClient()
  const po = useQuery({
    queryKey: key("purchase-orders", poId),
    queryFn: () => call((t) => getPurchaseOrder(shopId, poId, t)),
  })
  const [receiving, setReceiving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const canManage = can("manage_inventory")
  const data = po.data
  const outstanding = data?.items.some((l) => l.receivedQuantity < l.orderedQuantity)

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="text-xl">{data?.supplierName ?? "Purchase order"}</SheetTitle>
          {data && <SheetDescription>Ordered {formatDateTime(data.orderedAt)}</SheetDescription>}
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-6">
          {po.isPending && <LoadingRows />}
          {po.isError && <ErrorState error={po.error} onRetry={() => po.refetch()} />}
          {data && (
            <>
              {data.notes && <p className="text-sm">{data.notes}</p>}
              <ul className="flex flex-col divide-y rounded-xl border">
                {data.items.map((l) => (
                  <li key={l.id} className="flex flex-col gap-1 p-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{l.itemName}</span>
                      {l.unitCost !== null && (
                        <span className="text-sm tabular-nums text-muted-foreground">
                          {formatMoney(l.unitCost * l.orderedQuantity)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span>
                        {formatQuantity(l.receivedQuantity, l.unit)} of {formatQuantity(l.orderedQuantity, l.unit)} received
                      </span>
                      {l.discrepancy < 0 && <Badge variant="outline">{formatQuantity(-l.discrepancy, l.unit)} short</Badge>}
                      {l.discrepancy > 0 && <Badge variant="outline">{formatQuantity(l.discrepancy, l.unit)} extra</Badge>}
                      {l.discrepancy === 0 && <Badge variant="secondary">Complete</Badge>}
                    </div>
                  </li>
                ))}
              </ul>
              {data.totalCost > 0 && (
                <div className="flex justify-between font-semibold">
                  <span>Total cost</span>
                  <span className="tabular-nums">{formatMoney(data.totalCost)}</span>
                </div>
              )}

              {canManage && !receiving && (
                <div className="flex flex-wrap gap-2">
                  <Button size="lg" variant={outstanding ? "default" : "outline"} onClick={() => setReceiving(true)}>
                    <PackageCheck /> Receive a delivery
                  </Button>
                  {data.receipts.length === 0 && (
                    <Button size="lg" variant="outline" onClick={() => setDeleting(true)}>
                      <Trash2 /> Delete
                    </Button>
                  )}
                </div>
              )}
              {receiving && (
                <section className="flex flex-col gap-3 rounded-xl border p-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Receive a delivery</h3>
                    <Button variant="ghost" size="icon" aria-label="Cancel receiving" onClick={() => setReceiving(false)}>
                      <X />
                    </Button>
                  </div>
                  <ReceiveForm po={data} onDone={() => setReceiving(false)} />
                </section>
              )}

              {data.receipts.length > 0 && (
                <section className="flex flex-col gap-2">
                  <h3 className="font-semibold">Deliveries</h3>
                  <ul className="flex flex-col divide-y rounded-xl border">
                    {data.receipts.map((r) => (
                      <li key={r.id} className="flex flex-col gap-1 p-3 text-sm">
                        <span className="font-medium">{formatDateTime(r.receivedAt)}</span>
                        {r.items.map((i) => (
                          <span key={i.id}>
                            {formatQuantity(i.quantityReceived, i.unit)} {i.itemName}
                          </span>
                        ))}
                        {r.notes && <span className="text-muted-foreground">{r.notes}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
        <ConfirmDialog
          open={deleting}
          onOpenChange={setDeleting}
          title="Delete this purchase order?"
          description="Nothing has been received against it, so stock isn't affected."
          confirmLabel="Delete"
          destructive
          onConfirm={async () => {
            await call((t) => deletePurchaseOrder(shopId, poId, t))
            await queryClient.invalidateQueries({ queryKey: key("purchase-orders") })
            onClose()
            toast.success("Purchase order deleted")
          }}
        />
      </SheetContent>
    </Sheet>
  )
}

export function PurchasesTab() {
  const { shopId, call, can, key } = useShopApi()
  const queryClient = useQueryClient()
  const orders = useQuery({
    queryKey: key("purchase-orders"),
    queryFn: () => call((t) => listPurchaseOrders(shopId, t)),
  })
  const [creating, setCreating] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const sorted = [...(orders.data ?? [])].sort((a, b) => b.orderedAt.localeCompare(a.orderedAt))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Log what you order, then receive deliveries against it.</p>
        {can("manage_inventory") && (
          <div className="flex flex-wrap gap-2">
            <ReceiptScanButton />
            <Button onClick={() => setCreating(true)}>
              <Plus /> New purchase order
            </Button>
          </div>
        )}
      </div>
      {orders.isPending && <LoadingRows />}
      {orders.isError && <ErrorState error={orders.error} onRetry={() => orders.refetch()} />}
      {orders.data?.length === 0 && <EmptyState title="No purchase orders yet" />}
      {sorted.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((po) => (
            <li key={po.id}>
              <button
                type="button"
                onClick={() => setSelectedId(po.id)}
                className="flex min-h-14 w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{po.supplierName ?? "No supplier"}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatDateTime(po.orderedAt)} · {po.itemCount} item{po.itemCount === 1 ? "" : "s"}
                  </span>
                </span>
                {po.totalCost > 0 && <span className="tabular-nums">{formatMoney(po.totalCost)}</span>}
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedId && <OrderSheet poId={selectedId} onClose={() => setSelectedId(null)} />}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New purchase order</DialogTitle>
            <DialogDescription>Record what you&apos;ve ordered.</DialogDescription>
          </DialogHeader>
          {creating && (
            <NewOrderForm
              onDone={async (po) => {
                await queryClient.invalidateQueries({ queryKey: key("purchase-orders") })
                setCreating(false)
                setSelectedId(po.id)
                toast.success("Purchase order saved")
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
