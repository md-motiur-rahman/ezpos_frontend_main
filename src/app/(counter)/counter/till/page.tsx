"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Ban, Percent, Printer, ShoppingBasket } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"
import { toast } from "sonner"

import { ErrorState, FullPageSpinner } from "@/components/common"
import { MenuBrowser } from "@/components/counter/menu-browser"
import { OfflineCashSheet, OfflineReceiptDialog } from "@/components/counter/offline-sale"
import { ItemSheet } from "@/components/counter/item-sheet"
import { DiscountDialog, PrepDialog } from "@/components/counter/order-dialogs"
import {
  CartLines,
  EstimateRow,
  OrderDetailsFields,
  OrderTotals,
  PlacedOrderLines,
  SpinnerButton,
  StatusBadge,
  orderTitle,
} from "@/components/counter/order-panel"
import { PaymentSheet } from "@/components/counter/payment-sheet"
import { Receipt } from "@/components/counter/receipt"
import { useCounter } from "@/components/counter/staff-session"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  addOrderItems,
  cancelOrder,
  createOrder,
  getOrder,
  getReceiptInfo,
  getTillCategories,
  getTillMenu,
  recordPayment,
  setLineDiscount,
  setOrderDiscount,
  voidLine,
  type DiscountInput,
  type PaymentInput,
} from "@/lib/api/endpoints/counter"
import { friendlyError, isApiError } from "@/lib/api/errors"
import type { Order, OrderItem, OrderType, ResolvedMenuItem } from "@/lib/api/types"
import { estimatedTotal, toOrderLines, type CartLine } from "@/lib/cart"
import { useConnectivity } from "@/lib/connectivity"
import { formatMoney } from "@/lib/format"
import { withOfflineCache } from "@/lib/offline-cache"
import { queueCashSale, type QueuedSale } from "@/lib/offline-queue"
import { ck } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

interface Draft {
  type: OrderType
  tableNumber: string
  customerName: string
}

const EMPTY_DRAFT: Draft = { type: "takeaway", tableNumber: "", customerName: "" }

function Till() {
  const { session, run, can } = useCounter()
  const shopId = session!.staff.shopId
  const queryClient = useQueryClient()
  const router = useRouter()
  const orderId = useSearchParams().get("order")

  const [lines, setLines] = useState<CartLine[]>([])
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [picked, setPicked] = useState<ResolvedMenuItem | null>(null)
  const [panelOpen, setPanelOpen] = useState(false) // phones only
  const [placing, setPlacing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [discountFor, setDiscountFor] = useState<"order" | OrderItem | null>(null)
  const [voiding, setVoiding] = useState<OrderItem | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [receiptFor, setReceiptFor] = useState<{ order: Order; change: number | null } | null>(null)
  const [cashOffline, setCashOffline] = useState(false)
  const [offlineReceipt, setOfflineReceipt] = useState<QueuedSale | null>(null)
  const offline = useConnectivity() === "offline"

  // Menu, categories and shop details fall back to this tablet's last copy when offline.
  const menu = useQuery({
    queryKey: ck.menu(shopId),
    queryFn: () => withOfflineCache(`menu.${shopId}`, () => run((t, s) => getTillMenu(t, s))),
  })
  const categories = useQuery({
    queryKey: ck.categories(shopId),
    queryFn: () => withOfflineCache(`categories.${shopId}`, () => run((t, s) => getTillCategories(t, s))),
  })
  const shop = useQuery({
    queryKey: ck.receiptInfo(shopId),
    queryFn: () => withOfflineCache(`receipt-info.${shopId}`, () => run((t, s) => getReceiptInfo(t, s))),
    staleTime: Infinity,
  })
  const order = useQuery({
    queryKey: ck.order(shopId, orderId ?? ""),
    queryFn: () => run((t, s) => getOrder(t, s, orderId!)),
    enabled: orderId !== null,
  })

  const live = orderId ? order.data : undefined
  // The first payment locks an order: no more items, discounts or cancelling.
  const editable = live ? live.status === "open" && live.payments.length === 0 : true

  function openOrder(id: string | null) {
    router.replace(id ? `/counter/till?order=${id}` : "/counter/till")
  }

  function saved(next: Order) {
    queryClient.setQueryData(ck.order(shopId, next.id), next)
    void queryClient.invalidateQueries({ queryKey: ck.orders(shopId), exact: true })
    return next
  }

  function addLine(line: CartLine) {
    if (live && !editable) {
      toast.error("This order already has a payment, so it can't change. Start a new order.")
      return
    }
    setLines((current) => {
      const same = current.find((l) => l.key === line.key)
      if (!same) return [...current, line]
      return current.map((l) => (l.key === line.key ? { ...l, quantity: Math.min(99, l.quantity + line.quantity) } : l))
    })
  }

  function newOrder() {
    setLines([])
    setDraft(EMPTY_DRAFT)
    setReceiptFor(null)
    setPanelOpen(false)
    openOrder(null)
  }

  const draftProblem =
    draft.type === "dine_in" && !draft.tableNumber.trim() ? "Enter a table number for an eat-in order." : null

  async function place() {
    setPlacing(true)
    try {
      if (live) {
        saved(await run((t, s) => addOrderItems(t, s, live.id, toOrderLines(lines))))
        toast.success("Items added to the order")
      } else {
        const created = saved(
          await run((t, s) =>
            createOrder(t, s, {
              type: draft.type,
              ...(draft.type === "dine_in" ? { tableNumber: draft.tableNumber.trim() } : {}),
              ...(draft.customerName.trim() ? { customerName: draft.customerName.trim() } : {}),
              items: toOrderLines(lines),
            })
          )
        )
        toast.success(`Order #${created.orderNumber ?? ""} placed`)
        openOrder(created.id)
      }
      setLines([])
    } catch (err) {
      toast.error(
        isApiError(err, 0)
          ? live
            ? "Lost the connection. This order can't change until it's back."
            : "Lost the connection — the till is offline now. Take it as a cash sale and it'll sync later."
          : friendlyError(err)
      )
    } finally {
      setPlacing(false)
    }
  }

  function takeOfflineCash(tendered: number) {
    const sale = queueCashSale({
      shopId,
      lines,
      type: draft.type,
      tableNumber: draft.tableNumber.trim() || undefined,
      customerName: draft.customerName.trim() || undefined,
      tendered,
      takenBy: session!.staff.fullName,
    })
    setCashOffline(false)
    setLines([])
    setDraft(EMPTY_DRAFT)
    setPanelOpen(false)
    setOfflineReceipt(sale)
  }

  async function pay(input: PaymentInput) {
    const next = saved(await run((t, s) => recordPayment(t, s, live!.id, input)))
    const latest = next.payments[next.payments.length - 1]
    if (next.balanceDue <= 0) {
      setPaying(false)
      setReceiptFor({ order: next, change: latest?.change ?? null })
    } else {
      toast.success(`${formatMoney(latest?.amount ?? 0)} taken. ${formatMoney(next.balanceDue)} left to pay.`)
    }
    return next
  }

  async function applyDiscount(input: DiscountInput) {
    const target = discountFor
    if (!live || !target) return
    saved(
      await run((t, s) =>
        target === "order" ? setOrderDiscount(t, s, live.id, input) : setLineDiscount(t, s, live.id, target.id, input)
      )
    )
  }

  if (menu.isPending || categories.isPending) return <FullPageSpinner />
  if (menu.isError || categories.isError) {
    return (
      <ErrorState
        error={menu.error ?? categories.error}
        onRetry={() => {
          void menu.refetch()
          void categories.refetch()
        }}
      />
    )
  }

  const cartCount = lines.reduce((n, l) => n + l.quantity, 0)

  // --- the right-hand panel ------------------------------------------------
  // In the phone sheet the header leaves room for the sheet's own close button.
  const panel = (inSheet: boolean) => (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("flex items-center justify-between gap-2 border-b px-4 py-3", inSheet && "pr-14")}>
        {live ? (
          <div className="min-w-0">
            <p className="truncate font-semibold">{orderTitle(live)}</p>
            <StatusBadge status={live.status} />
          </div>
        ) : (
          <p className="font-semibold">New order</p>
        )}
        {(live || lines.length > 0) && (
          <Button variant="outline" size="sm" onClick={newOrder}>
            {live ? "New order" : "Clear"}
          </Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3">
        {offline && (
          <Alert>
            <AlertDescription>
              Offline: cash sales only, no discounts. Sales are saved on this tablet and sync when the connection is
              back. The kitchen screen won&apos;t show them — tell the kitchen yourself.
            </AlertDescription>
          </Alert>
        )}
        {orderId && order.isPending && <p className="text-muted-foreground">Loading the order…</p>}
        {orderId && order.isError && (
          <Alert variant="destructive">
            <AlertDescription>{friendlyError(order.error)}</AlertDescription>
          </Alert>
        )}

        {!live && !orderId && (
          <OrderDetailsFields
            type={draft.type}
            tableNumber={draft.tableNumber}
            customerName={draft.customerName}
            onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
          />
        )}

        {live && (
          <PlacedOrderLines
            order={live}
            editable={editable}
            canDiscount={can("apply_discount")}
            onDiscount={(line) => setDiscountFor(line)}
            onVoid={(line) => setVoiding(line)}
          />
        )}

        {lines.length > 0 && (
          <section className="flex flex-col">
            {live && <h3 className="text-sm font-medium text-muted-foreground">Adding to this order</h3>}
            <CartLines
              lines={lines}
              onQuantity={(key, quantity) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, quantity } : l)))}
              onRemove={(key) => setLines((ls) => ls.filter((l) => l.key !== key))}
            />
          </section>
        )}

        {!live && lines.length === 0 && !orderId && (
          <p className="py-8 text-center text-muted-foreground">Tap a category, then an item to add it.</p>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t p-4">
        {lines.length > 0 ? (
          <>
            <EstimateRow lines={lines} />
            {draftProblem && !live && <p className="text-sm text-muted-foreground">{draftProblem}</p>}
            {offline && !live ? (
              <Button size="lg" disabled={!!draftProblem} onClick={() => setCashOffline(true)}>
                Take cash · {formatMoney(estimatedTotal(lines))}
              </Button>
            ) : (
              <SpinnerButton size="lg" pending={placing} disabled={(!!draftProblem && !live) || (offline && !!live)} onClick={place}>
                {live ? `Add ${cartCount} item${cartCount === 1 ? "" : "s"} to order` : "Place order"}
              </SpinnerButton>
            )}
          </>
        ) : live ? (
          <>
            <OrderTotals order={live} />
            {live.status === "open" && live.total === 0 && live.items.some((i) => !i.void) && (
              <p className="text-sm text-muted-foreground">This order comes to £0, so there&apos;s nothing to pay.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {editable && can("apply_discount") && (
                <Button variant="outline" onClick={() => setDiscountFor("order")}>
                  <Percent /> {live.discount ? "Edit discount" : "Discount"}
                </Button>
              )}
              {editable && (
                <Button variant="outline" onClick={() => setCancelling(true)}>
                  <Ban /> Cancel order
                </Button>
              )}
              {live.payments.length > 0 && (
                <Button variant="outline" onClick={() => setReceiptFor({ order: live, change: null })}>
                  <Printer /> Receipt
                </Button>
              )}
            </div>
            {(live.status === "open" || live.status === "partially_paid") && live.balanceDue > 0 && (
              <Button size="lg" onClick={() => setPaying(true)}>
                Take payment · {formatMoney(live.balanceDue)}
              </Button>
            )}
          </>
        ) : null}
      </div>
    </div>
  )

  return (
    <div className="flex h-full min-h-0">
      <div className="@container min-h-0 flex-1 overflow-y-auto pb-20 md:pb-0">
        <MenuBrowser categories={categories.data} items={menu.data} onPick={setPicked} />
      </div>

      <aside className="hidden w-[360px] shrink-0 border-l md:block lg:w-[400px]">{panel(false)}</aside>

      {/* Phones: the order lives in a sheet behind a bottom bar. */}
      <div className="fixed inset-x-0 bottom-0 border-t bg-background p-3 md:hidden">
        <Button size="lg" className="w-full justify-between" onClick={() => setPanelOpen(true)}>
          <span className="flex items-center gap-2">
            <ShoppingBasket />
            {live ? orderTitle(live) : `${cartCount} item${cartCount === 1 ? "" : "s"}`}
          </span>
          <span className="tabular-nums">
            {formatMoney(live && lines.length === 0 ? live.balanceDue : estimatedTotal(lines))}
          </span>
        </Button>
      </div>
      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="bottom" className="h-[90svh] gap-0 p-0 md:hidden">
          <SheetHeader className="sr-only">
            <SheetTitle>Order</SheetTitle>
          </SheetHeader>
          {panel(true)}
        </SheetContent>
      </Sheet>

      <ItemSheet item={picked} onClose={() => setPicked(null)} onAdd={addLine} />

      {live && <PaymentSheet order={live} open={paying} onClose={() => setPaying(false)} onPay={pay} />}

      <DiscountDialog
        open={discountFor !== null}
        title={discountFor === "order" ? "Discount the whole order" : `Discount ${discountFor?.itemName ?? ""}`}
        current={discountFor === "order" ? (live?.discount ?? null) : (discountFor?.discount ?? null)}
        onClose={() => setDiscountFor(null)}
        onSubmit={applyDiscount}
      />

      <PrepDialog
        open={voiding !== null}
        title={`Void ${voiding?.itemName ?? "this item"}?`}
        description="The line stays on the order, crossed out, and stops counting toward the total."
        confirmLabel="Void item"
        onClose={() => setVoiding(null)}
        onConfirm={async (input) => saved(await run((t, s) => voidLine(t, s, live!.id, voiding!.id, input)))}
      />

      <PrepDialog
        open={cancelling}
        title="Cancel this order?"
        description="Nothing has been paid yet. The order is kept in history as cancelled."
        confirmLabel="Cancel order"
        onClose={() => setCancelling(false)}
        onConfirm={async (input) => {
          saved(await run((t, s) => cancelOrder(t, s, live!.id, input)))
          toast.success("Order cancelled")
          newOrder()
        }}
      />

      <OfflineCashSheet
        open={cashOffline}
        total={estimatedTotal(lines)}
        onClose={() => setCashOffline(false)}
        onTake={takeOfflineCash}
      />
      <OfflineReceiptDialog sale={offlineReceipt} shop={shop.data} onClose={() => setOfflineReceipt(null)} />

      <Dialog open={receiptFor !== null} onOpenChange={(o) => !o && setReceiptFor(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{receiptFor?.order.balanceDue === 0 ? "Paid" : "Receipt"}</DialogTitle>
          </DialogHeader>
          {receiptFor && (
            <>
              {receiptFor.change !== null && receiptFor.change > 0 && (
                <div className="rounded-xl border-2 border-primary p-4 text-center">
                  <p className="text-sm text-muted-foreground">Change to give</p>
                  <p className="text-4xl font-semibold tabular-nums">{formatMoney(receiptFor.change)}</p>
                </div>
              )}
              <Receipt order={receiptFor.order} shop={shop.data} />
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print
            </Button>
            <Button onClick={newOrder}>New order</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function TillPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Till />
    </Suspense>
  )
}
