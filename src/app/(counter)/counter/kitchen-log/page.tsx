"use client"

import { useQuery } from "@tanstack/react-query"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"

import { EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { CounterPage } from "@/components/counter/counter-page"
import { useCounter } from "@/components/counter/staff-session"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { listKitchenHistory } from "@/lib/api/endpoints/counter"
import type { OrderItemStatus } from "@/lib/api/types"
import { cn } from "@/lib/utils"

const STATUS: Record<OrderItemStatus, string> = { pending: "New", in_progress: "Making", ready: "Ready", served: "Served" }
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })

function KitchenLog() {
  const { session, run } = useCounter()
  const shopId = session!.staff.shopId
  const [day, setDay] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate())
  })
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
  const isToday = next > new Date()
  const log = useQuery({
    queryKey: ["counter", shopId, "kitchen-log", day.toISOString()],
    queryFn: () => run((t, s) => listKitchenHistory(t, s, day, next)),
  })

  const move = (n: number) => setDay((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => move(-1)}>
          <ChevronLeft />
        </Button>
        <span className="min-w-40 text-center font-semibold">
          {isToday ? "Today" : day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}
        </span>
        <Button variant="outline" size="icon" aria-label="Next day" disabled={isToday} onClick={() => move(1)}>
          <ChevronRight />
        </Button>
      </div>
      {log.isPending && <LoadingRows rows={4} />}
      {log.isError && <ErrorState error={log.error} onRetry={() => log.refetch()} />}
      {log.data?.orders.length === 0 && <EmptyState title="No orders that day" />}
      {log.data?.truncated && <p className="text-sm text-muted-foreground">Showing the latest 100 orders.</p>}
      {log.data && log.data.orders.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {log.data.orders.map((o) => {
            const cancelled = o.status === "cancelled"
            return (
              <li key={o.id} className={cn("flex flex-col gap-2 rounded-2xl border p-4", cancelled && "opacity-60")}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      #{o.orderNumber ?? "—"} · {o.type === "dine_in" ? `Table ${o.tableNumber}` : "Takeaway"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {time(o.createdAt)}
                      {o.customerName ? ` · ${o.customerName}` : ""}
                    </p>
                  </div>
                  <Badge variant={cancelled ? "destructive" : "outline"}>
                    {cancelled ? "Cancelled" : o.kitchenStatus ? STATUS[o.kitchenStatus] : "—"}
                  </Badge>
                </div>
                <ul className="flex flex-col gap-1 text-sm">
                  {o.items.map((i) => (
                    <li key={i.id} className={cn("flex justify-between gap-2", i.void !== null && "line-through text-muted-foreground")}>
                      <span>
                        {i.quantity} × {i.itemName}
                        {i.variantName ? ` · ${i.variantName}` : ""}
                      </span>
                      <span className="text-muted-foreground">{i.void !== null ? "Voided" : STATUS[i.status]}</span>
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default function KitchenLogPage() {
  return (
    <CounterPage title="Kitchen log" needs="view_kds">
      <KitchenLog />
    </CounterPage>
  )
}
