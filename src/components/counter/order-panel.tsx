"use client"

import { Loader2, Minus, Percent, Plus, Trash2, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Order, OrderItem, OrderStatus, OrderType } from "@/lib/api/types"
import { estimatedTotal, lineTotal, type CartLine } from "@/lib/cart"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

export const STATUS_LABELS: Record<OrderStatus, string> = {
  open: "Open",
  partially_paid: "Part paid",
  paid: "Paid",
  partially_refunded: "Part refunded",
  refunded: "Refunded",
  cancelled: "Cancelled",
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge
      variant={status === "cancelled" ? "destructive" : status === "open" ? "outline" : "secondary"}
      className="h-6"
    >
      {STATUS_LABELS[status]}
    </Badge>
  )
}

export function orderTitle(order: { orderNumber: number | null; type: OrderType; tableNumber: string | null; customerName: string | null }) {
  const where = order.type === "dine_in" ? `Table ${order.tableNumber}` : "Takeaway"
  return `#${order.orderNumber ?? "—"} · ${where}${order.customerName ? ` · ${order.customerName}` : ""}`
}

// --- the cart (lines not yet sent to the API) --------------------------------

export function CartLines({
  lines,
  onQuantity,
  onRemove,
}: {
  lines: CartLine[]
  onQuantity: (key: string, quantity: number) => void
  onRemove: (key: string) => void
}) {
  return (
    <ul className="flex flex-col divide-y">
      {lines.map((line) => (
        <li key={line.key} className="flex flex-col gap-2 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">
                {line.name}
                {line.variantName && <span className="text-muted-foreground"> · {line.variantName}</span>}
              </p>
              {line.options.length > 0 && (
                <p className="text-sm text-muted-foreground">{line.options.map((o) => o.name).join(", ")}</p>
              )}
            </div>
            <span className="shrink-0 tabular-nums">{formatMoney(lineTotal(line))}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`One fewer ${line.name}`}
                onClick={() => (line.quantity > 1 ? onQuantity(line.key, line.quantity - 1) : onRemove(line.key))}
              >
                <Minus />
              </Button>
              <span className="w-8 text-center font-medium tabular-nums">{line.quantity}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`One more ${line.name}`}
                onClick={() => onQuantity(line.key, Math.min(99, line.quantity + 1))}
              >
                <Plus />
              </Button>
            </div>
            <Button variant="ghost" size="icon" className="ml-auto" aria-label={`Remove ${line.name}`} onClick={() => onRemove(line.key)}>
              <Trash2 />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** The order-type picker and its details, shown before an order exists. */
export function OrderDetailsFields({
  type,
  tableNumber,
  customerName,
  onChange,
}: {
  type: OrderType
  tableNumber: string
  customerName: string
  onChange: (patch: Partial<{ type: OrderType; tableNumber: string; customerName: string }>) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {(["takeaway", "dine_in"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => onChange({ type: t })}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-lg border text-sm font-medium",
              type === t ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            )}
          >
            {t === "takeaway" ? "Takeaway" : "Eat in"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {type === "dine_in" && (
          <Input
            aria-label="Table number"
            placeholder="Table no."
            value={tableNumber}
            maxLength={20}
            onChange={(e) => onChange({ tableNumber: e.target.value })}
          />
        )}
        <Input
          aria-label="Customer name"
          placeholder="Name (optional)"
          value={customerName}
          maxLength={100}
          className={type === "dine_in" ? "" : "col-span-2"}
          onChange={(e) => onChange({ customerName: e.target.value })}
        />
      </div>
    </div>
  )
}

export function EstimateRow({ lines }: { lines: CartLine[] }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-muted-foreground">Estimated total</span>
      <span className="text-xl font-semibold tabular-nums">{formatMoney(estimatedTotal(lines))}</span>
    </div>
  )
}

// --- a placed order (every figure from the API) ------------------------------

function OrderLine({
  line,
  editable,
  canDiscount,
  canVoid,
  onDiscount,
  onVoid,
}: {
  line: OrderItem
  editable: boolean
  canDiscount: boolean
  canVoid: boolean
  onDiscount: (line: OrderItem) => void
  onVoid: (line: OrderItem) => void
}) {
  const voided = line.void !== null
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className={cn("min-w-0", voided && "text-muted-foreground line-through")}>
          <p className="font-medium">
            {line.quantity} × {line.itemName}
            {line.variantName && <span className="text-muted-foreground"> · {line.variantName}</span>}
          </p>
          {line.modifiers.length > 0 && (
            <p className="text-sm text-muted-foreground">{line.modifiers.map((m) => m.name).join(", ")}</p>
          )}
        </div>
        <div className="shrink-0 text-right tabular-nums">
          {voided ? (
            <span className="text-sm text-muted-foreground">Voided</span>
          ) : (
            <>
              {line.discount && <p className="text-sm text-muted-foreground line-through">{formatMoney(line.lineTotal)}</p>}
              <p>{formatMoney(line.total)}</p>
            </>
          )}
        </div>
      </div>
      {editable && !voided && (
        <div className="flex gap-2">
          {canDiscount && (
            <Button variant="outline" size="sm" onClick={() => onDiscount(line)}>
              <Percent /> {line.discount ? "Edit discount" : "Discount"}
            </Button>
          )}
          {canVoid && (
            <Button variant="outline" size="sm" onClick={() => onVoid(line)}>
              <X /> Void
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", muted && "text-sm text-muted-foreground")}>
      <span>{label}</span>
      <span className={cn("tabular-nums", strong && "text-xl font-semibold")}>{value}</span>
    </div>
  )
}

export function OrderTotals({ order }: { order: Order }) {
  return (
    <div className="flex flex-col gap-1">
      {(order.itemDiscountTotal > 0 || order.discountAmount > 0) && (
        <Row label="Before discounts" value={formatMoney(order.subtotal)} muted />
      )}
      {order.itemDiscountTotal > 0 && <Row label="Item discounts" value={`−${formatMoney(order.itemDiscountTotal)}`} muted />}
      {order.discountAmount > 0 && <Row label="Order discount" value={`−${formatMoney(order.discountAmount)}`} muted />}
      <Row label="Total" value={formatMoney(order.total)} strong />
      {order.vatRate !== null && <Row label={`Includes VAT (${order.vatRate}%)`} value={formatMoney(order.vatAmount)} muted />}
      {order.amountPaid > 0 && <Row label="Paid" value={formatMoney(order.amountPaid)} muted />}
      {order.amountRefunded > 0 && <Row label="Refunded" value={`−${formatMoney(order.amountRefunded)}`} muted />}
      {/* After a refund the API's balanceDue grows again — that's not money owed. */}
      {order.status === "partially_paid" && <Row label="Left to pay" value={formatMoney(order.balanceDue)} />}
    </div>
  )
}

export function PlacedOrderLines({
  order,
  editable,
  canDiscount,
  onDiscount,
  onVoid,
}: {
  order: Order
  editable: boolean
  canDiscount: boolean
  onDiscount: (line: OrderItem) => void
  onVoid: (line: OrderItem) => void
}) {
  // The API won't void the last live line — cancelling the order is the way out.
  const liveLines = order.items.filter((i) => i.void === null).length
  return (
    <ul className="flex flex-col divide-y">
      {order.items.map((line) => (
        <OrderLine
          key={line.id}
          line={line}
          editable={editable}
          canDiscount={canDiscount}
          canVoid={liveLines > 1}
          onDiscount={onDiscount}
          onVoid={onVoid}
        />
      ))}
    </ul>
  )
}

export function SpinnerButton({
  pending,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { pending?: boolean }) {
  return (
    <Button {...props} disabled={props.disabled || pending}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  )
}
