"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronRight, Plus, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { EmptyState, ErrorState, LoadingRows, SelectField, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { createWastageLog, getWastageLog, listInventoryItems, listWastageLogs } from "@/lib/api/endpoints/back-office"
import { friendlyError, isApiError } from "@/lib/api/errors"
import type { WastageLog, WastageReason } from "@/lib/api/types"
import { formatDateTime, formatQuantity } from "@/lib/format"

export const WASTAGE_REASON_LABELS: Record<WastageReason, string> = {
  spoiled: "Spoiled",
  damaged: "Damaged",
  expired: "Out of date",
  prep_error: "Prep mistake",
  other: "Other",
}

const REASONS = Object.keys(WASTAGE_REASON_LABELS) as WastageReason[]
const isQty = (raw: string) => /^\d+(\.\d+)?$/.test(raw.trim()) && Number(raw) > 0

interface Line {
  key: number
  inventoryItemId: string
  quantity: string
  reason: WastageReason
  notes: string
}

/** Logging wastage takes it out of stock. Also used to dispose of an expired item. */
export function WastageForm({
  initialItemId,
  initialReason = "spoiled",
  onDone,
}: {
  initialItemId?: string
  initialReason?: WastageReason
  onDone: (log: WastageLog) => void
}) {
  const { shopId, call, key } = useShopApi()
  const items = useQuery({ queryKey: key("inventory"), queryFn: () => call((t) => listInventoryItems(shopId, t)) })
  const [lines, setLines] = useState<Line[]>([
    { key: 1, inventoryItemId: initialItemId ?? "", quantity: "", reason: initialReason, notes: "" },
  ])
  const [notes, setNotes] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sortedItems = [...(items.data ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  const update = (k: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === k ? { ...l, ...patch } : l)))
  const valid = lines.every((l) => l.inventoryItemId && isQty(l.quantity))
  const duplicate = new Set(lines.map((l) => l.inventoryItemId)).size !== lines.length

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid || duplicate) return
    setPending(true)
    setError(null)
    try {
      const log = await call((t) =>
        createWastageLog(
          shopId,
          {
            ...(notes.trim() ? { notes: notes.trim() } : {}),
            items: lines.map((l) => ({
              inventoryItemId: l.inventoryItemId,
              quantityWasted: Number(l.quantity),
              reason: l.reason,
              ...(l.notes.trim() ? { notes: l.notes.trim() } : {}),
            })),
          },
          t
        )
      )
      onDone(log)
    } catch (err) {
      setError(
        isApiError(err, 409)
          ? "That's more than the stock on record. Do a stock count first, or enter a smaller amount."
          : friendlyError(err)
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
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
                aria-label="Amount wasted"
                placeholder={item ? `Amount (${item.unit})` : "Amount"}
                inputMode="decimal"
                value={line.quantity}
                onChange={(e) => update(line.key, { quantity: e.target.value })}
              />
              <SelectField
                value={line.reason}
                onChange={(v) => update(line.key, { reason: v })}
                options={REASONS.map((r) => ({ value: r, label: WASTAGE_REASON_LABELS[r] }))}
              />
            </div>
            {item && (
              <span className="text-sm text-muted-foreground">
                {formatQuantity(item.quantityOnHand, item.unit)} in stock
              </span>
            )}
            <Input
              aria-label="What happened"
              placeholder="What happened (optional)"
              value={line.notes}
              onChange={(e) => update(line.key, { notes: e.target.value })}
            />
          </div>
        )
      })}
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          setLines((ls) => [
            ...ls,
            { key: Math.max(...ls.map((l) => l.key)) + 1, inventoryItemId: "", quantity: "", reason: "spoiled", notes: "" },
          ])
        }
      >
        <Plus /> Add another item
      </Button>
      <Input aria-label="Notes" placeholder="Notes for the whole log (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {duplicate && (
        <p className="text-sm text-destructive">
          Each item can appear once. Wasted the same item for two reasons? Log them separately.
        </p>
      )}
      <FormError message={error} />
      <p className="text-sm text-muted-foreground">This takes the amounts out of stock and can&apos;t be undone.</p>
      <Button type="submit" size="lg" disabled={!valid || duplicate || pending}>
        {pending && <Spinner />}
        Log wastage
      </Button>
    </form>
  )
}

function LogSheet({ logId, onClose }: { logId: string; onClose: () => void }) {
  const { shopId, call, key } = useShopApi()
  const log = useQuery({ queryKey: key("wastage", logId), queryFn: () => call((t) => getWastageLog(shopId, logId, t)) })
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-xl">Wastage</SheetTitle>
          {log.data && <SheetDescription>{formatDateTime(log.data.wastedAt)}</SheetDescription>}
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4 pb-6">
          {log.isPending && <LoadingRows />}
          {log.isError && <ErrorState error={log.error} onRetry={() => log.refetch()} />}
          {log.data?.notes && <p className="text-sm">{log.data.notes}</p>}
          {log.data && (
            <ul className="flex flex-col divide-y rounded-xl border">
              {log.data.items.map((i) => (
                <li key={i.id} className="flex flex-col gap-0.5 p-3">
                  <span className="flex justify-between gap-3">
                    <span className="font-medium">{i.itemName}</span>
                    <span className="tabular-nums">{formatQuantity(i.quantityWasted, i.unit)}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {WASTAGE_REASON_LABELS[i.reason]}
                    {i.notes ? ` — ${i.notes}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function WastageTab() {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  const logs = useQuery({ queryKey: key("wastage"), queryFn: () => call((t) => listWastageLogs(shopId, t)) })
  const [logging, setLogging] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const sorted = [...(logs.data ?? [])].sort((a, b) => b.wastedAt.localeCompare(a.wastedAt))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Anything thrown away — spoiled, dropped, out of date.</p>
        <Button onClick={() => setLogging(true)}>
          <Plus /> Log wastage
        </Button>
      </div>
      {logs.isPending && <LoadingRows />}
      {logs.isError && <ErrorState error={logs.error} onRetry={() => logs.refetch()} />}
      {logs.data?.length === 0 && <EmptyState title="No wastage logged" />}
      {sorted.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((log) => (
            <li key={log.id}>
              <button
                type="button"
                onClick={() => setSelectedId(log.id)}
                className="flex min-h-14 w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{formatDateTime(log.wastedAt)}</span>
                  <span className="text-sm text-muted-foreground">
                    {log.itemCount} item{log.itemCount === 1 ? "" : "s"}
                    {log.notes ? ` · ${log.notes}` : ""}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedId && <LogSheet logId={selectedId} onClose={() => setSelectedId(null)} />}

      <Dialog open={logging} onOpenChange={setLogging}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Log wastage</DialogTitle>
            <DialogDescription>Record what was thrown away and why.</DialogDescription>
          </DialogHeader>
          {logging && (
            <WastageForm
              onDone={async () => {
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: key("wastage") }),
                  queryClient.invalidateQueries({ queryKey: key("inventory") }),
                ])
                setLogging(false)
                toast.success("Wastage logged — stock updated")
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
