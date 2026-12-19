"use client"

import { useQueryClient } from "@tanstack/react-query"
import { CloudOff, RefreshCw, Wifi } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, Spinner } from "@/components/common"
import { useCounter } from "@/components/counter/staff-session"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { syncOfflineOrder } from "@/lib/api/endpoints/counter"
import { pingServer, useConnectivity } from "@/lib/connectivity"
import { formatDateTime, formatMoney } from "@/lib/format"
import {
  removeQueuedSale,
  retryQueuedSale,
  syncOfflineSales,
  useIsSyncing,
  useOfflineSales,
  type QueuedSale,
} from "@/lib/offline-queue"
import { cn } from "@/lib/utils"

const RETRY_EVERY_MS = 30_000

/** Live/offline badge for the counter bar, and the engine that sends queued sales. */
export function ConnectionStatus() {
  const { session, run } = useCounter()
  const shopId = session!.staff.shopId
  const queryClient = useQueryClient()
  const connectivity = useConnectivity()
  const sales = useOfflineSales(shopId)
  const [open, setOpen] = useState(false)
  const syncing = useIsSyncing()
  const [removing, setRemoving] = useState<QueuedSale | null>(null)

  const pending = sales.filter((s) => s.status === "pending").length
  const problems = sales.filter((s) => s.status !== "pending").length

  const sync = useCallback(
    async (manual = false) => {
      const result = await syncOfflineSales(shopId, (payload) => run((token, s) => syncOfflineOrder(token, s, payload)))
      if (result.synced > 0) {
        toast.success(`${result.synced} offline sale${result.synced === 1 ? "" : "s"} synced`)
        void queryClient.invalidateQueries({ queryKey: ["counter", shopId, "orders"] })
      }
      if (manual && result.stopped === "offline") toast.error("Still can't reach the server.")
      if (manual && result.stopped === "server") toast.error("The server had a problem. It'll retry shortly.")
    },
    [run, shopId, queryClient]
  )

  // Send waiting sales as soon as we're back, then keep retrying while any remain.
  useEffect(() => {
    if (connectivity !== "online" || pending === 0) return
    void sync()
    const timer = setInterval(() => void sync(), RETRY_EVERY_MS)
    return () => clearInterval(timer)
  }, [connectivity, pending, sync])

  const offline = connectivity === "offline"
  const label = offline
    ? pending > 0
      ? `Offline · ${pending} waiting`
      : "Offline"
    : syncing || pending > 0
      ? `Syncing ${pending}`
      : problems > 0
        ? `${problems} need${problems === 1 ? "s" : ""} attention`
        : "Live"

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Connection: ${label}. Show offline sales`}
        className={cn(
          "flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium",
          offline && "border-destructive text-destructive",
          !offline && problems > 0 && "border-amber-500 text-amber-700"
        )}
      >
        {offline ? (
          <CloudOff className="size-5" />
        ) : syncing ? (
          <RefreshCw className="size-4 animate-spin" />
        ) : (
          <span className={cn("size-2.5 rounded-full", problems > 0 ? "bg-amber-500" : "bg-emerald-500")} />
        )}
        <span className={cn("whitespace-nowrap", !offline && pending === 0 && problems === 0 && "hidden lg:inline")}>
          {label}
        </span>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-xl">
              {offline ? <CloudOff className="size-5" /> : <Wifi className="size-5" />}
              {offline ? "Offline" : "Connected"}
            </SheetTitle>
            <SheetDescription>
              {offline
                ? "The till can't reach the server. You can still take cash sales — they're saved on this tablet and sent automatically when the connection is back."
                : "Everything you ring up goes straight to the server."}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-4 pb-6">
            <Button
              variant="outline"
              size="lg"
              disabled={syncing}
              onClick={async () => {
                if (offline && !(await pingServer())) {
                  toast.error("Still can't reach the server.")
                  return
                }
                await sync(true)
              }}
            >
              {syncing ? <Spinner /> : <RefreshCw />} {offline ? "Check connection" : "Sync now"}
            </Button>

            {sales.length === 0 ? (
              <p className="text-muted-foreground">No offline sales waiting.</p>
            ) : (
              <ul className="flex flex-col divide-y rounded-xl border">
                {sales.map((sale) => (
                  <li key={sale.payload.clientOrderId} className="flex flex-col gap-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium tabular-nums">{formatMoney(sale.display.total)} cash</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDateTime(sale.payload.occurredAt)} · {sale.display.takenBy}
                        </p>
                        <p className="truncate text-sm">
                          {sale.display.lines.map((l) => `${l.quantity} × ${l.name}`).join(", ")}
                        </p>
                      </div>
                      <Badge variant={sale.status === "pending" ? "outline" : "destructive"}>
                        {sale.status === "pending" ? "Waiting" : sale.status === "conflict" ? "Clash" : "Refused"}
                      </Badge>
                    </div>
                    {sale.error && <p className="text-sm text-destructive">{sale.error}</p>}
                    {sale.status !== "pending" && (
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => retryQueuedSale(sale.payload.clientOrderId)}>
                          Try again
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setRemoving(sale)}>
                          Remove
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {problems > 0 && (
              <p className="text-sm text-muted-foreground">
                A refused sale usually means an item was deleted from the menu since. The cash was still taken, so note
                it down before removing it.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this offline sale?"
        description={
          removing
            ? `${formatMoney(removing.display.total)} in cash was taken for it. Once removed it won't reach your reports.`
            : ""
        }
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (removing) removeQueuedSale(removing.payload.clientOrderId)
        }}
      />
    </>
  )
}
