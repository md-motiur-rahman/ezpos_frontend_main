"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Camera } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { SelectField, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  createPurchaseOrder,
  listInventoryItems,
  listReceiptAliases,
  listSuppliers,
  normalizeReceiptWording,
  receiveStock,
  saveReceiptAliases,
  scanReceipt,
  type ParsedReceipt,
} from "@/lib/api/endpoints/back-office"
import { friendlyError, isApiError } from "@/lib/api/errors"
import type { InventoryItem } from "@/lib/api/types"

const SKIP = "skip"
const NO_SUPPLIER = "none"
const MAX_EDGE = 1600 // px — plenty for text, and keeps the upload small

/** Shrinks the photo to a JPEG no larger than MAX_EDGE on its long side. */
async function toJpegBase64(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1]
}

/** Converts a receipt quantity into the stock item's unit when they're simple metric pairs. */
function convert(quantity: number, from: string | null, to: string) {
  const factors: Record<string, Record<string, number>> = {
    kg: { g: 1000 },
    g: { kg: 0.001 },
    L: { ml: 1000 },
    ml: { L: 0.001, l: 0.001 },
  }
  const f = from ? factors[from]?.[to] : undefined
  return f ? Number((quantity * f).toFixed(3)) : quantity
}

interface Row {
  rawText: string
  itemId: string
  quantity: string
  lineTotal: string
  unit: ParsedReceipt["lines"][number]["unit"]
}

function Review({ parsed, items, onDone }: { parsed: ParsedReceipt; items: InventoryItem[]; onDone: () => void }) {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  const aliases = useQuery({ queryKey: key("receipt-aliases"), queryFn: () => call((t) => listReceiptAliases(shopId, t)) })
  const suppliers = useQuery({ queryKey: key("suppliers"), queryFn: () => call((t) => listSuppliers(shopId, t)) })
  const guess = parsed.supplierNameGuess?.toLowerCase()
  const [supplierId, setSupplierId] = useState<string | null>(null)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [receiveNow, setReceiveNow] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Kept once saved, so retrying a failed delivery doesn't create a second purchase order.
  const [savedPo, setSavedPo] = useState<Awaited<ReturnType<typeof createPurchaseOrder>> | null>(null)

  // Pre-fill once the remembered wording and suppliers have loaded.
  if (rows === null && aliases.data) {
    const known = new Map(aliases.data.map((a) => [a.wording, a.inventoryItemId]))
    setRows(
      parsed.lines.map((line) => {
        const itemId = known.get(normalizeReceiptWording(line.rawText)) ?? SKIP
        const item = items.find((i) => i.id === itemId)
        const qty = line.quantity ?? null
        return {
          rawText: line.rawText,
          itemId: item ? itemId : SKIP,
          quantity: qty === null ? "" : String(item ? convert(qty, line.unit, item.unit) : qty),
          lineTotal: line.unitCost === null ? "" : line.unitCost.toFixed(2),
          unit: line.unit,
        }
      })
    )
  }
  if (supplierId === null && suppliers.data) {
    const match = guess ? suppliers.data.find((s) => s.name.toLowerCase().includes(guess) || guess.includes(s.name.toLowerCase())) : undefined
    setSupplierId(match?.id ?? NO_SUPPLIER)
  }

  if (!rows) return <Spinner />

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  // The amount restarts from the receipt, in the chosen item's unit.
  const chooseItem = (i: number, itemId: string) => {
    const item = items.find((it) => it.id === itemId)
    const { quantity, unit } = parsed.lines[i]
    update(i, { itemId, ...(item && quantity != null ? { quantity: String(convert(quantity, unit, item.unit)) } : {}) })
  }
  const used = rows.filter((r) => r.itemId !== SKIP)
  const qtyOk = (r: Row) => /^\d+(\.\d+)?$/.test(r.quantity.trim()) && Number(r.quantity) > 0
  const costOk = (r: Row) => r.lineTotal.trim() === "" || /^\d+(\.\d{1,2})?$/.test(r.lineTotal.trim())
  const duplicate = new Set(used.map((r) => r.itemId)).size !== used.length
  const valid = used.length > 0 && used.every((r) => qtyOk(r) && costOk(r)) && !duplicate

  async function submit() {
    if (!valid) return
    setPending(true)
    setError(null)
    let po = savedPo
    try {
      po ??= await call((t) =>
        createPurchaseOrder(
          shopId,
          {
            ...(supplierId && supplierId !== NO_SUPPLIER ? { supplierId } : {}),
            notes: parsed.supplierNameGuess ? `Scanned receipt — ${parsed.supplierNameGuess}` : "Scanned receipt",
            items: used.map((r) => ({
              inventoryItemId: r.itemId,
              quantity: Number(r.quantity),
              // The receipt prints line totals; purchase orders want a per-unit cost.
              ...(r.lineTotal.trim() ? { unitCost: Number(r.lineTotal) / Number(r.quantity) } : {}),
            })),
          },
          t
        )
      )
      setSavedPo(po)
      const { id, items: poItems } = po
      if (receiveNow) {
        await call((t) =>
          receiveStock(
            shopId,
            id,
            { notes: "Received from scanned receipt", items: poItems.map((l) => ({ purchaseOrderItemId: l.id, quantityReceived: l.orderedQuantity })) },
            t
          )
        )
      }
      // Remember the wording so the next receipt from this supplier is pre-matched.
      await call((t) => saveReceiptAliases(shopId, used.map((r) => ({ wording: r.rawText, inventoryItemId: r.itemId })), t)).catch(() => {})
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key("purchase-orders") }),
        queryClient.invalidateQueries({ queryKey: key("inventory") }),
        queryClient.invalidateQueries({ queryKey: key("receipt-aliases") }),
      ])
      toast.success(receiveNow ? "Receipt logged and added to stock" : "Receipt logged as a purchase order")
      onDone()
    } catch (err) {
      setError(po ? `The purchase was saved, but the stock wasn't added. ${friendlyError(err)}` : friendlyError(err))
      if (po) void queryClient.invalidateQueries({ queryKey: key("purchase-orders") })
    } finally {
      setPending(false)
    }
  }

  const sortedItems = [...items].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="flex flex-col gap-4">
      <fieldset disabled={pending || savedPo !== null} className="flex min-w-0 flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Supplier{parsed.supplierNameGuess ? ` (receipt says “${parsed.supplierNameGuess}”)` : ""}
          <SelectField
            value={supplierId ?? NO_SUPPLIER}
            onChange={setSupplierId}
            options={[
              { value: NO_SUPPLIER, label: "No supplier" },
              ...(suppliers.data ?? []).map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
        </label>
        <p className="text-sm text-muted-foreground">
          Match each line to a stock item, or skip it. Check the amounts — they&apos;re read by AI.
        </p>
        {rows.map((r, i) => {
          const item = items.find((it) => it.id === r.itemId)
          return (
            <div key={i} className="flex flex-col gap-2 rounded-xl border p-3">
              <p className="font-medium">{r.rawText}</p>
              <SelectField
                value={r.itemId}
                onChange={(v) => chooseItem(i, v)}
                options={[{ value: SKIP, label: "Skip this line" }, ...sortedItems.map((it) => ({ value: it.id, label: it.name }))]}
              />
              {item && (
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    aria-label={`Quantity of ${r.rawText}`}
                    placeholder={`Quantity (${item.unit})`}
                    inputMode="decimal"
                    value={r.quantity}
                    onChange={(e) => update(i, { quantity: e.target.value })}
                  />
                  <Input
                    aria-label={`Line total for ${r.rawText}`}
                    placeholder="Line total £ (optional)"
                    inputMode="decimal"
                    value={r.lineTotal}
                    onChange={(e) => update(i, { lineTotal: e.target.value })}
                  />
                  <span className="col-span-2 text-xs text-muted-foreground">
                    In {item.unit}
                    {r.unit && r.unit !== item.unit ? ` (receipt said ${r.unit})` : ""}
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </fieldset>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5" checked={receiveNow} onChange={(e) => setReceiveNow(e.target.checked)} />
        It&apos;s already arrived — add it to stock now
      </label>
      {duplicate && <p className="text-sm text-destructive">Two lines point at the same stock item — combine them or skip one.</p>}
      <FormError message={error} />
      <Button size="lg" disabled={!valid || pending} onClick={submit}>
        {pending && <Spinner />}
        Log {used.length} item{used.length === 1 ? "" : "s"}
      </Button>
    </div>
  )
}

export function ReceiptScanButton() {
  const { shopId, call, key } = useShopApi()
  const items = useQuery({ queryKey: key("inventory"), queryFn: () => call((t) => listInventoryItems(shopId, t)) })
  const [open, setOpen] = useState(false)
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    setPending(true)
    setError(null)
    try {
      const imageBase64 = await toJpegBase64(file)
      const result = await call((t) => scanReceipt(shopId, { imageBase64, mimeType: "image/jpeg" }, t))
      if (result.lines.length === 0) setError("No items could be read from that photo. Try a sharper, flatter shot.")
      else setParsed(result)
    } catch (err) {
      setError(
        isApiError(err, 503)
          ? "Receipt scanning isn't switched on for this server yet."
          : isApiError(err, 429)
            ? "This shop has used its receipt scans for now. Try again later or add the order by hand."
            : friendlyError(err)
      )
    } finally {
      setPending(false)
    }
  }

  function close() {
    setOpen(false)
    setParsed(null)
    setError(null)
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Camera /> Scan a receipt
      </Button>
      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Scan a receipt</DialogTitle>
            <DialogDescription>Take a photo of a supplier receipt and we&apos;ll read the items off it.</DialogDescription>
          </DialogHeader>
          {open && !parsed && (
            <div className="flex flex-col gap-3">
              <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-center hover:bg-muted/50">
                {pending ? <Spinner /> : <Camera className="size-8" />}
                <span className="font-medium">{pending ? "Reading the receipt…" : "Take or choose a photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={pending}
                  onChange={(e) => {
                    void onFile(e.target.files?.[0])
                    e.target.value = "" // so the same photo can be chosen again after an error
                  }}
                />
              </label>
              <FormError message={error} />
            </div>
          )}
          {parsed && <Review parsed={parsed} items={items.data ?? []} onDone={close} />}
        </DialogContent>
      </Dialog>
    </>
  )
}
