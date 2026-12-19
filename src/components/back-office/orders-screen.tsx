"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Printer, RotateCcw, ShoppingBasket } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { EmptyState, ErrorState, FullPageSpinner } from "@/components/common"
import { RefundDialog } from "@/components/counter/order-dialogs"
import { OrderTotals, PlacedOrderLines, StatusBadge, orderTitle } from "@/components/counter/order-panel"
import { Receipt } from "@/components/counter/receipt"
import { useShopApi } from "@/components/back-office/shop-api"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { getOrder, getReceiptInfo, listOrders, refundPayment } from "@/lib/api/endpoints/counter"
import { friendlyError } from "@/lib/api/errors"
import type { Order, OrderSummary, Payment } from "@/lib/api/types"
import { formatDateTime, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

type Filter = "open" | "today" | "all"

const FILTERS: { id: Filter; label: string }[] = [
  { id: "open", label: "Unpaid" },
  { id: "today", label: "Today" },
  { id: "all", label: "All" },
]

function todayYmd() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function matches(order: OrderSummary, filter: Filter) {
  if (filter === "open") return order.status === "open" || order.status === "partially_paid"
  if (filter === "today") return order.orderDate.slice(0, 10) === todayYmd()
  return true
}

function OrderDetail({
  orderId,
  onPrint,
  openInTill,
}: {
  orderId: string
  onPrint: (order: Order) => void
  openInTill: boolean
}) {
  const { shopId, call, can, key } = useShopApi()
  const queryClient = useQueryClient()
  const [refunding, setRefunding] = useState<Payment | null>(null)
  const order = useQuery({
    queryKey: key("orders", orderId),
    queryFn: () => call((t) => getOrder(t, shopId, orderId)),
  })

  if (order.isPending) return <FullPageSpinner />
  if (order.isError) {
    return (
      <Alert variant="destructive" className="m-4">
        <AlertDescription>{friendlyError(order.error)}</AlertDescription>
      </Alert>
    )
  }
  const o = order.data
  const resumable = openInTill && (o.status === "open" || o.status === "partially_paid")

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <StatusBadge status={o.status} />
          <span>{formatDateTime(o.createdAt)}</span>
        </div>
        {o.cancellation && (
          <p className="text-sm text-muted-foreground">
            Cancelled {formatDateTime(o.cancellation.cancelledAt)}
            {o.cancellation.reason ? ` — ${o.cancellation.reason}` : ""}
          </p>
        )}
        <PlacedOrderLines order={o} editable={false} canDiscount={false} onDiscount={() => {}} onVoid={() => {}} />
        <OrderTotals order={o} />

        {o.payments.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">Payments</h3>
            <ul className="flex flex-col divide-y rounded-xl border">
              {o.payments.map((p) => (
                <li key={p.id} className="flex flex-col gap-2 p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{p.method === "cash" ? "Cash" : "Card"}</span>
                    <span className="tabular-nums">{formatMoney(p.amount)}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">{formatDateTime(p.createdAt)}</span>
                  {p.refunds.map((r) => (
                    <div key={r.id} className="flex justify-between gap-3 text-sm text-muted-foreground">
                      <span>Refunded{r.reason ? ` — ${r.reason}` : ""}</span>
                      <span className="tabular-nums">−{formatMoney(r.amount)}</span>
                    </div>
                  ))}
                  {can("apply_discount") && p.netAmount > 0 && (
                    <Button variant="outline" size="sm" className="self-start" onClick={() => setRefunding(p)}>
                      <RotateCcw /> Refund
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="flex flex-wrap gap-2 border-t p-4">
        {o.payments.length > 0 && (
          <Button variant="outline" size="lg" onClick={() => onPrint(o)}>
            <Printer /> Receipt
          </Button>
        )}
        {resumable && (
          <Link href={`/counter/till?order=${o.id}`} className={cn(buttonVariants({ size: "lg" }), "flex-1")}>
            <ShoppingBasket /> Open in till
          </Link>
        )}
      </div>

      <RefundDialog
        open={refunding !== null}
        method={refunding?.method ?? "cash"}
        refundable={refunding?.netAmount ?? 0}
        onClose={() => setRefunding(null)}
        onConfirm={async (input) => {
          const next = await call((t) => refundPayment(t, shopId, o.id, refunding!.id, input))
          queryClient.setQueryData(key("orders", o.id), next)
          void queryClient.invalidateQueries({ queryKey: key("orders"), exact: true })
          toast.success(`${formatMoney(input.amount)} refunded`)
        }}
      />
    </>
  )
}

/** Order history with detail, receipts and refunds. The counter can also reopen an unpaid order in the till. */
export function OrdersScreen({ openInTill = false, padded = true }: { openInTill?: boolean; padded?: boolean }) {
  const { shopId, call, key } = useShopApi()
  const [filter, setFilter] = useState<Filter>(openInTill ? "open" : "today")
  const [selected, setSelected] = useState<OrderSummary | null>(null)
  const [printing, setPrinting] = useState<Order | null>(null)

  const orders = useQuery({
    queryKey: key("orders"),
    queryFn: () => call((t) => listOrders(t, shopId)),
    refetchInterval: 30_000,
  })
  const shop = useQuery({
    queryKey: key("receipt-info"),
    queryFn: () => call((t) => getReceiptInfo(t, shopId)),
    staleTime: Infinity,
  })

  const rows = (orders.data ?? [])
    .filter((o) => matches(o, filter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return (
    <div className={cn("flex flex-col", padded && "h-full min-h-0")}>
      <div className={cn("flex items-center gap-2", padded ? "border-b px-3 py-3 md:px-5" : "pb-4")}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium",
              filter === f.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className={cn("min-h-0 flex-1", padded && "overflow-y-auto p-3 md:p-5")}>
        {orders.isPending ? (
          <FullPageSpinner />
        ) : orders.isError ? (
          <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={filter === "open" ? "No unpaid orders" : "No orders yet"}
            description={filter === "open" ? "Every order is paid or cancelled." : "Orders placed on the till show up here."}
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => setSelected(o)}
                  className="flex min-h-24 w-full flex-col gap-2 rounded-2xl border p-4 text-left transition-colors hover:bg-muted"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{orderTitle(o)}</span>
                    <StatusBadge status={o.status} />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {o.itemCount} item{o.itemCount === 1 ? "" : "s"} · {formatDateTime(o.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="p-4">
            <SheetTitle className="text-xl">{selected ? orderTitle(selected) : ""}</SheetTitle>
          </SheetHeader>
          {selected && <OrderDetail key={selected.id} orderId={selected.id} onPrint={setPrinting} openInTill={openInTill} />}
        </SheetContent>
      </Sheet>

      <Sheet open={printing !== null} onOpenChange={(open) => !open && setPrinting(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-4 overflow-y-auto p-4 sm:max-w-md">
          <SheetHeader className="p-0">
            <SheetTitle>Receipt</SheetTitle>
          </SheetHeader>
          {printing && <Receipt order={printing} shop={shop.data} />}
          <Button size="lg" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </SheetContent>
      </Sheet>
    </div>
  )
}
