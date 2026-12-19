"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, ChefHat, Loader2 } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, EmptyState, ErrorState, FullPageSpinner } from "@/components/common"
import { useCounter } from "@/components/counter/staff-session"
import { useKitchenSocket, type SocketState } from "@/components/counter/use-kitchen-socket"
import { Badge } from "@/components/ui/badge"
import { listKitchenOrders, setItemStatus } from "@/lib/api/endpoints/counter"
import { friendlyError } from "@/lib/api/errors"
import type { KdsOrder, OrderItemStatus } from "@/lib/api/types"
import { ck } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

const NEXT_STATUS: Record<OrderItemStatus, OrderItemStatus | null> = {
  pending: "in_progress",
  in_progress: "ready",
  ready: "served",
  served: null,
}

const STATUS_LABEL: Record<OrderItemStatus, string> = {
  pending: "New",
  in_progress: "Making",
  ready: "Ready",
  served: "Served",
}

const STATUS_STYLE: Record<OrderItemStatus, string> = {
  pending: "bg-background",
  in_progress: "bg-amber-50 border-amber-300",
  ready: "bg-emerald-50 border-emerald-400",
  served: "bg-muted text-muted-foreground",
}

/** Same rule as the server's board: not cancelled, something still to serve. */
function stillOnBoard(order: KdsOrder) {
  return order.status !== "cancelled" && order.items.some((i) => i.void === null && i.status !== "served")
}

function useElapsed() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return (iso: string) => {
    const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
    return minutes < 1 ? "just now" : `${minutes} min`
  }
}

function ConnectionPill({ state }: { state: SocketState }) {
  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <span
        className={cn(
          "size-2.5 rounded-full",
          state === "live" ? "bg-emerald-500" : state === "connecting" ? "bg-amber-400" : "bg-destructive"
        )}
      />
      {state === "live" ? "Live" : state === "connecting" ? "Connecting…" : "Offline — retrying"}
    </span>
  )
}

export default function KitchenPage() {
  const { session, run, signOut } = useCounter()
  const shopId = session!.staff.shopId
  const queryClient = useQueryClient()
  const elapsed = useElapsed()
  const [busyItem, setBusyItem] = useState<string | null>(null)
  const [confirmReady, setConfirmReady] = useState<{ order: KdsOrder; itemId: string } | null>(null)

  const board = useQuery({
    queryKey: ck.kitchen(shopId),
    queryFn: () => run((t, s) => listKitchenOrders(t, s)),
    // Fallback in case the live feed is quietly down.
    refetchInterval: 60_000,
  })

  const upsert = useCallback(
    (order: KdsOrder) => {
      queryClient.setQueryData<KdsOrder[]>(ck.kitchen(shopId), (current = []) => {
        const rest = current.filter((o) => o.id !== order.id)
        if (!stillOnBoard(order)) return rest
        return [...rest, order].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      })
    },
    [queryClient, shopId]
  )

  const socket = useKitchenSocket({
    shopId,
    run,
    onOrder: (order) => {
      const known = queryClient.getQueryData<KdsOrder[]>(ck.kitchen(shopId))?.some((o) => o.id === order.id)
      if (!known && stillOnBoard(order)) toast.info(`New order #${order.orderNumber ?? ""}`)
      upsert(order)
    },
    onReconnect: () => void board.refetch(),
    onUnauthorized: (message) => void signOut(message),
  })

  async function advance(order: KdsOrder, itemId: string, status: OrderItemStatus) {
    setBusyItem(itemId)
    try {
      upsert(await run((t, s) => setItemStatus(t, s, order.id, itemId, status)))
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusyItem(null)
    }
  }

  async function bumpOrder(order: KdsOrder) {
    for (const item of order.items) {
      if (item.void === null && item.status === "ready") await advance(order, item.id, "served")
    }
  }

  if (board.isPending) return <FullPageSpinner />
  if (board.isError) return <ErrorState error={board.error} onRetry={() => void board.refetch()} />

  const orders = board.data

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-3 border-b px-3 py-3 md:px-5">
        <h1 className="text-lg font-semibold">
          Kitchen · {orders.length} order{orders.length === 1 ? "" : "s"}
        </h1>
        <ConnectionPill state={socket} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3 md:p-5">
        {orders.length === 0 ? (
          <EmptyState title="All caught up" description="New orders appear here the moment the till places them." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {orders.map((order) => {
              const live = order.items.filter((i) => i.void === null)
              const allReady = live.every((i) => i.status === "ready" || i.status === "served")
              return (
                <li key={order.id} className="flex flex-col rounded-2xl border">
                  <div className="flex items-start justify-between gap-2 border-b p-4">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold">#{order.orderNumber ?? "—"}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {order.type === "dine_in" ? `Table ${order.tableNumber}` : "Takeaway"}
                        {order.customerName ? ` · ${order.customerName}` : ""}
                      </p>
                    </div>
                    <Badge variant="outline" className="h-6 shrink-0 tabular-nums">
                      {elapsed(order.createdAt)}
                    </Badge>
                  </div>
                  <ul className="flex flex-1 flex-col gap-2 p-3">
                    {order.items.map((item) => {
                      const voided = item.void !== null
                      const next = NEXT_STATUS[item.status]
                      const busy = busyItem === item.id
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            disabled={voided || !next || busy}
                            onClick={() =>
                              next === "ready"
                                ? setConfirmReady({ order, itemId: item.id })
                                : next && void advance(order, item.id, next)
                            }
                            className={cn(
                              "flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors",
                              voided ? "border-dashed text-muted-foreground line-through" : STATUS_STYLE[item.status]
                            )}
                          >
                            <span className="min-w-0">
                              <span className="font-medium">
                                {item.quantity} × {item.itemName}
                                {item.variantName ? ` · ${item.variantName}` : ""}
                              </span>
                              {item.modifiers.length > 0 && (
                                <span className="block text-sm text-muted-foreground">
                                  {item.modifiers.map((m) => m.name).join(", ")}
                                </span>
                              )}
                            </span>
                            <span className="flex shrink-0 items-center gap-1 text-sm font-medium">
                              {busy ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : voided ? (
                                "Voided"
                              ) : (
                                <>
                                  {item.status === "ready" && <Check className="size-4" />}
                                  {STATUS_LABEL[item.status]}
                                </>
                              )}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  {allReady && (
                    <div className="border-t p-3">
                      <button
                        type="button"
                        onClick={() => void bumpOrder(order)}
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground"
                      >
                        <ChefHat className="size-5" /> Served — clear from board
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmReady !== null}
        onOpenChange={(open) => !open && setConfirmReady(null)}
        title="Mark as ready?"
        description="Marking an item ready takes its ingredients out of stock. That can't be undone."
        confirmLabel="Mark ready"
        onConfirm={async () => {
          const target = confirmReady!
          await advance(target.order, target.itemId, "ready")
        }}
      />
    </div>
  )
}
