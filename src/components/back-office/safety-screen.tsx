"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, History, Printer, ScanBarcode } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { WastageForm } from "@/components/back-office/wastage-tab"
import { EmptyState, ErrorState, LoadingRows, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  createScan,
  listExpiredScans,
  listLatestScans,
  listScans,
  printScanLabel,
  resolveScan,
} from "@/lib/api/endpoints/back-office"
import { friendlyError, isApiError } from "@/lib/api/errors"
import type { InventoryScan, ScanPrint, ScanState } from "@/lib/api/types"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

function todayYmd() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** Whole days from today to a calendar date (negative = past). */
function daysUntil(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number)
  const [ty, tm, td] = todayYmd().split("-").map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86_400_000)
}

function expiryText(ymd: string) {
  const days = daysUntil(ymd)
  if (days < 0) return `Expired ${formatCalendarDate(ymd)}`
  if (days === 0) return "Use by today"
  if (days === 1) return "Use by tomorrow"
  return `Use by ${formatCalendarDate(ymd)} · ${days} days`
}

const STATE_LABELS: Record<ScanState, string> = { sealed: "Sealed", opened: "Opened" }

/** The printable label. Printing shows only this (see .print-label in globals.css). */
function Label({ print }: { print: ScanPrint }) {
  return (
    <div className="print-label mx-auto flex w-full max-w-xs flex-col gap-1 rounded-xl border-2 border-foreground p-4 text-center font-mono">
      <p className="text-lg font-semibold">{print.label.itemName}</p>
      <p className="text-sm">Use by</p>
      <p className="text-2xl font-semibold">{formatCalendarDate(print.label.expiresOn)}</p>
      <p className="text-xs">{print.label.sku}</p>
    </div>
  )
}

function useLabelPrinter() {
  const { shopId, call } = useShopApi()
  const [label, setLabel] = useState<ScanPrint | null>(null)
  const autoPrint = useRef(false)
  const [pending, setPending] = useState<string | null>(null)
  /** `auto`: open the print dialog as soon as the label is on screen. */
  async function printFor(scan: InventoryScan, auto = false) {
    setPending(scan.id)
    try {
      // Each print is recorded (reprinting a damaged label is normal).
      autoPrint.current = auto
      setLabel(await call((t) => printScanLabel(shopId, scan.id, t)))
    } catch (err) {
      autoPrint.current = false
      toast.error(friendlyError(err))
    } finally {
      setPending(null)
    }
  }
  useEffect(() => {
    if (!label || !autoPrint.current) return
    autoPrint.current = false
    // After the dialog has painted, so the label is what gets printed.
    const frame = requestAnimationFrame(() => window.print())
    return () => cancelAnimationFrame(frame)
  }, [label])
  const dialog = (
    <Dialog open={label !== null} onOpenChange={(o) => !o && setLabel(null)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Expiry label</DialogTitle>
          <DialogDescription>Print it and stick it on the container.</DialogDescription>
        </DialogHeader>
        {label && <Label print={label} />}
        <DialogFooter>
          <Button onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
  return { printFor, pending, dialog }
}

function ScanForm({ onScanned }: { onScanned: (scan: InventoryScan) => void }) {
  const { shopId, call } = useShopApi()
  const [sku, setSku] = useState("")
  const [state, setState] = useState<ScanState>("opened")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!sku.trim()) return
    setPending(true)
    setError(null)
    try {
      onScanned(await call((t) => createScan(shopId, { sku: sku.trim(), state }, t)))
      setSku("")
    } catch (err) {
      setError(
        isApiError(err, 404)
          ? "No stock item has that barcode. Add it to the item in Inventory first."
          : isApiError(err, 400)
            ? `That item has no ${state === "sealed" ? "sealed" : "opened"} shelf life set. Add one to the item in Inventory.`
            : friendlyError(err)
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border p-4">
      <div className="grid grid-cols-2 gap-2">
        {(["opened", "sealed"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={state === s}
            onClick={() => setState(s)}
            className={cn(
              "flex min-h-12 items-center justify-center rounded-xl border font-medium",
              state === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            )}
          >
            {s === "opened" ? "Just opened / prepped" : "Sealed (new delivery)"}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label="Barcode or SKU"
          placeholder="Scan or type the barcode"
          value={sku}
          autoComplete="off"
          onChange={(e) => setSku(e.target.value)}
          className="h-12 text-base"
        />
        <Button type="submit" size="lg" disabled={!sku.trim() || pending}>
          {pending ? <Spinner /> : <ScanBarcode />} Get date
        </Button>
      </div>
      <FormError message={error} />
    </form>
  )
}

function ResolveDialog({ scan, onClose }: { scan: InventoryScan | null; onClose: () => void }) {
  const { shopId, call, key, can } = useShopApi()
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<"choose" | "waste">("choose")
  const [notes, setNotes] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canWaste = can("view_inventory")

  async function resolve(input: { wastageLogId?: string; notes?: string }) {
    if (!scan) return
    setPending(true)
    setError(null)
    try {
      await call((t) => resolveScan(shopId, scan.id, input, t))
      await queryClient.invalidateQueries({ queryKey: key("safety") })
      toast.success(`${scan.itemName} cleared`)
      close()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  function close() {
    setMode("choose")
    setNotes("")
    setError(null)
    onClose()
  }

  return (
    <Dialog open={scan !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{scan ? `Clear ${scan.itemName}` : "Clear"}</DialogTitle>
          <DialogDescription>
            {scan ? `${STATE_LABELS[scan.state]} item past its date (${formatCalendarDate(scan.expiresOn)}).` : ""}
          </DialogDescription>
        </DialogHeader>
        {scan && mode === "choose" && (
          <div className="flex flex-col gap-4">
            {canWaste && (
              <Button size="lg" onClick={() => setMode("waste")}>
                Thrown away — log it as wastage
              </Button>
            )}
            <div className="flex flex-col gap-2 rounded-xl border p-3">
              <p className="text-sm font-medium">Or dismiss it (already used up, wrong scan…)</p>
              <Input aria-label="Why it's being dismissed" placeholder="Reason (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <Button
                variant="outline"
                disabled={pending}
                onClick={() => resolve(notes.trim() ? { notes: notes.trim() } : {})}
              >
                {pending && <Spinner />}
                Dismiss
              </Button>
            </div>
            <FormError message={error} />
          </div>
        )}
        {scan && mode === "waste" && (
          <>
            <WastageForm
              initialItemId={scan.inventoryItemId}
              initialReason="expired"
              onDone={async (log) => {
                await queryClient.invalidateQueries({ queryKey: key("inventory") })
                await queryClient.invalidateQueries({ queryKey: key("wastage") })
                await resolve({ wastageLogId: log.id })
              }}
            />
            <FormError message={error} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

const LOG_PAGE = 30

/**
 * Every "opened / prepped" scan, newest first: what was opened, when, by whom
 * and its use-by date. The API returns the whole history (no paging), so it's shown a
 * page at a time.
 */
function OpenedLog() {
  const { shopId, call, key } = useShopApi()
  const log = useQuery({ queryKey: key("safety", "all"), queryFn: () => call((t) => listScans(shopId, t)) })
  const [shown, setShown] = useState(LOG_PAGE)
  const opened = (log.data ?? [])
    .filter((s) => s.state === "opened")
    .sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))

  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-semibold">
        <History className="size-5" /> Opened log
      </h2>
      {log.isPending && <LoadingRows rows={3} />}
      {log.isError && <ErrorState error={log.error} onRetry={() => log.refetch()} />}
      {log.data && opened.length === 0 && (
        <p className="text-sm text-muted-foreground">Nothing opened yet. Scan with “Just opened / prepped”.</p>
      )}
      {opened.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {opened.slice(0, shown).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 p-3">
              <span className="font-medium">{s.itemName}</span>
              <span className="text-sm text-muted-foreground">
                Opened {formatDateTime(s.scannedAt)}
                {s.scannedByName && ` by ${s.scannedByName}`} ·{" "}
                <span className={cn(daysUntil(s.expiresOn) < 0 && "text-destructive")}>
                  use by {formatCalendarDate(s.expiresOn)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {opened.length > shown && (
        <Button variant="outline" onClick={() => setShown((n) => n + LOG_PAGE)}>
          Show older ({opened.length - shown} more)
        </Button>
      )}
    </section>
  )
}

export function SafetyScreen() {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  const latest = useQuery({ queryKey: key("safety", "latest"), queryFn: () => call((t) => listLatestScans(shopId, t)) })
  const expired = useQuery({ queryKey: key("safety", "expired"), queryFn: () => call((t) => listExpiredScans(shopId, t)) })
  const [justScanned, setJustScanned] = useState<InventoryScan | null>(null)
  const [resolving, setResolving] = useState<InventoryScan | null>(null)
  const printer = useLabelPrinter()

  const expiredIds = new Set((expired.data ?? []).map((s) => s.id))
  // Past-date scans that aren't in the expired list have been cleared already.
  const current = [...(latest.data ?? [])]
    .filter((s) => !expiredIds.has(s.id) && daysUntil(s.expiresOn) >= 0)
    .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn))

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Date a container</h2>
        <ScanForm
          onScanned={async (scan) => {
            setJustScanned(scan)
            // An opened container always needs its label — print it straight away.
            if (scan.state === "opened") void printer.printFor(scan, true)
            await queryClient.invalidateQueries({ queryKey: key("safety") })
          }}
        />
        {justScanned && (
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-primary p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="text-lg font-semibold">{justScanned.itemName}</p>
              <p>
                {STATE_LABELS[justScanned.state]} · {expiryText(justScanned.expiresOn)}
              </p>
            </div>
            <Button size="lg" onClick={() => printer.printFor(justScanned)} disabled={printer.pending === justScanned.id}>
              {printer.pending === justScanned.id ? <Spinner /> : <Printer />} Print label
            </Button>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="size-5" /> Past their date
        </h2>
        {expired.isPending && <LoadingRows rows={2} />}
        {expired.isError && <ErrorState error={expired.error} onRetry={() => expired.refetch()} />}
        {expired.data?.length === 0 && <p className="text-sm text-muted-foreground">Nothing is out of date.</p>}
        {expired.data && expired.data.length > 0 && (
          <ul className="flex flex-col divide-y rounded-xl border border-destructive/40">
            {expired.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{s.itemName}</p>
                  <p className="text-sm text-destructive">
                    {STATE_LABELS[s.state]} · {expiryText(s.expiresOn)}
                  </p>
                </div>
                <Button variant="outline" onClick={() => setResolving(s)}>
                  Clear
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Dated containers</h2>
        {latest.isPending && <LoadingRows rows={3} />}
        {latest.isError && <ErrorState error={latest.error} onRetry={() => latest.refetch()} />}
        {latest.data && current.length === 0 && (
          <EmptyState title="Nothing dated yet" description="Scan a container's barcode above to work out its use-by date." />
        )}
        {current.length > 0 && (
          <ul className="flex flex-col divide-y rounded-xl border">
            {current.map((s) => {
              const days = daysUntil(s.expiresOn)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {s.itemName}
                      {days <= 1 && <Badge variant="outline">Soon</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {STATE_LABELS[s.state]} {formatDateTime(s.scannedAt)} · {expiryText(s.expiresOn)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Print a label for ${s.itemName}`}
                    disabled={printer.pending === s.id}
                    onClick={() => printer.printFor(s)}
                  >
                    {printer.pending === s.id ? <Spinner /> : <Printer />}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <OpenedLog />

      {printer.dialog}
      <ResolveDialog scan={resolving} onClose={() => setResolving(null)} />
    </div>
  )
}
