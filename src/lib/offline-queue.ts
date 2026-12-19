"use client"

import { useSyncExternalStore } from "react"

import type { OfflineOrderInput, OfflineOrderLine } from "@/lib/api/endpoints/counter"
import { ApiError } from "@/lib/api/client"
import type { OrderType } from "@/lib/api/types"
import { estimatedTotal, lineTotal, type CartLine } from "@/lib/cart"

// Sales rung up while the till couldn't reach the server. Each one is a
// finished, paid sale (the API only accepts paid ones), kept in this tablet's
// localStorage until the server confirms it. The id is generated here, so
// sending the same sale twice — a retry after a dropped reply — returns the
// original order instead of creating a duplicate.

export type QueueStatus = "pending" | "failed" | "conflict"

export interface QueuedSale {
  payload: OfflineOrderInput
  shopId: string
  status: QueueStatus
  /** Why the server refused it (failed / conflict). */
  error: string | null
  /** For the list and the receipt — the API never needs these. */
  display: {
    lines: { name: string; detail: string; quantity: number; total: number }[]
    total: number
    tendered: number
    change: number
    takenBy: string
  }
}

const KEY = "ezpos.offline.sales"
const listeners = new Set<() => void>()
let cache: QueuedSale[] | null = null

function read(): QueuedSale[] {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    cache = raw ? (JSON.parse(raw) as QueuedSale[]) : []
  } catch {
    cache = []
  }
  return cache
}

function write(next: QueuedSale[]) {
  cache = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage full or blocked: the sales still live in memory for this session.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Another tab on the same tablet changed the queue.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

const EMPTY: QueuedSale[] = []

export function useOfflineSales(shopId: string) {
  const all = useSyncExternalStore(subscribe, read, () => EMPTY)
  return all.filter((s) => s.shopId === shopId)
}

// --- building a sale ----------------------------------------------------------

const toPence = (pounds: number) => Math.round(pounds * 100)

function toOfflineLine(line: CartLine): OfflineOrderLine {
  // The cart's unit price includes extras; the API wants them separately.
  const extrasPence = line.options.reduce((sum, o) => sum + toPence(o.price), 0)
  return {
    ...(line.source === "master" ? { menuItemId: line.itemId } : { shopMenuItemId: line.itemId }),
    ...(line.variantId ? { variantId: line.variantId } : {}),
    quantity: line.quantity,
    unitPrice: (toPence(line.unitPrice) - extrasPence) / 100,
    ...(line.options.length ? { modifiers: line.options.map((o) => ({ modifierOptionId: o.id, priceDelta: o.price })) } : {}),
  }
}

export function queueCashSale(input: {
  shopId: string
  lines: CartLine[]
  type: OrderType
  tableNumber?: string
  customerName?: string
  tendered: number
  takenBy: string
}): QueuedSale {
  const total = estimatedTotal(input.lines)
  const sale: QueuedSale = {
    shopId: input.shopId,
    status: "pending",
    error: null,
    payload: {
      clientOrderId: crypto.randomUUID(),
      occurredAt: new Date().toISOString(),
      type: input.type,
      ...(input.type === "dine_in" && input.tableNumber ? { tableNumber: input.tableNumber } : {}),
      ...(input.customerName ? { customerName: input.customerName } : {}),
      items: input.lines.map(toOfflineLine),
      payment: { method: "cash", amountTendered: input.tendered },
    },
    display: {
      lines: input.lines.map((l) => ({
        name: l.name,
        detail: [l.variantName, ...l.options.map((o) => o.name)].filter(Boolean).join(", "),
        quantity: l.quantity,
        total: lineTotal(l),
      })),
      total,
      tendered: input.tendered,
      change: (toPence(input.tendered) - toPence(total)) / 100,
      takenBy: input.takenBy,
    },
  }
  write([...read(), sale])
  return sale
}

export function removeQueuedSale(clientOrderId: string) {
  write(read().filter((s) => s.payload.clientOrderId !== clientOrderId))
}

export function retryQueuedSale(clientOrderId: string) {
  write(read().map((s) => (s.payload.clientOrderId === clientOrderId ? { ...s, status: "pending", error: null } : s)))
}

// --- syncing ------------------------------------------------------------------

export interface SyncResult {
  synced: number
  /** Why the run stopped early, if it did. */
  stopped: "offline" | "signed-out" | "server" | null
}

let running: Promise<SyncResult> | null = null
const syncingListeners = new Set<() => void>()
const notifySyncing = () => syncingListeners.forEach((listener) => listener())

/** True while a sync run is sending sales. */
export function useIsSyncing() {
  return useSyncExternalStore(
    (listener) => {
      syncingListeners.add(listener)
      return () => {
        syncingListeners.delete(listener)
      }
    },
    () => running !== null,
    () => false
  )
}

/**
 * Sends every pending sale for this shop, oldest first, one at a time.
 * Only one run happens at once. `send` makes the call with the current staff
 * session (it throws an ApiError like any other call).
 */
export function syncOfflineSales(
  shopId: string,
  send: (payload: OfflineOrderInput) => Promise<unknown>
): Promise<SyncResult> {
  // A run is already going: let it finish, and don't report its results twice.
  if (running) return running.then((): SyncResult => ({ synced: 0, stopped: null }))
  running = (async () => {
    let synced = 0
    for (const sale of read().filter((s) => s.shopId === shopId && s.status === "pending")) {
      try {
        await send(sale.payload)
        removeQueuedSale(sale.payload.clientOrderId)
        synced++
      } catch (err) {
        const status = err instanceof ApiError ? err.status : -1
        if (status === 0) return { synced, stopped: "offline" as const }
        if (status === 401) return { synced, stopped: "signed-out" as const }
        if (status >= 500 || status === 429 || status === -1) return { synced, stopped: "server" as const }
        // The server looked at this sale and refused it. Keep it for a person to
        // deal with — the cash was taken, so it must never vanish silently.
        const message = err instanceof ApiError ? err.serverMessage : "Rejected"
        write(
          read().map((s) =>
            s.payload.clientOrderId === sale.payload.clientOrderId
              ? { ...s, status: status === 409 ? "conflict" : "failed", error: message }
              : s
          )
        )
      }
    }
    return { synced, stopped: null }
  })().finally(() => {
    running = null
    notifySyncing()
  })
  notifySyncing()
  return running
}
