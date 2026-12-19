"use client"

import type { Order, ReceiptInfo } from "@/lib/api/types"
import { formatCalendarDate, formatDateTime, formatMoney } from "@/lib/format"

/** A printable receipt. Every figure is the API's own — nothing is recalculated. */
export function Receipt({ order, shop }: { order: Order; shop?: ReceiptInfo }) {
  const lines = order.items.filter((i) => !i.void)
  return (
    <div className="receipt mx-auto flex w-full max-w-sm flex-col gap-3 font-mono text-sm">
      {shop && (
        <div className="text-center">
          <p className="text-base font-semibold">{shop.name}</p>
          <p>{[shop.addressLine1, shop.addressLine2, shop.city, shop.postcode].filter(Boolean).join(", ")}</p>
          <p>{shop.phone}</p>
        </div>
      )}
      <div className="flex justify-between border-y border-dashed py-2">
        <span>Order #{order.orderNumber ?? "—"}</span>
        <span>{formatCalendarDate(order.orderDate)}</span>
      </div>
      <ul className="flex flex-col gap-2">
        {lines.map((line) => (
          <li key={line.id} className="flex flex-col">
            <span className="flex justify-between gap-3">
              <span>
                {line.quantity} × {line.itemName}
                {line.variantName ? ` (${line.variantName})` : ""}
              </span>
              <span className="tabular-nums">{formatMoney(line.total)}</span>
            </span>
            {line.modifiers.map((m) => (
              <span key={m.id} className="pl-4 text-muted-foreground">
                + {m.name}
              </span>
            ))}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1 border-t border-dashed pt-2">
        {order.discountAmount > 0 && (
          <span className="flex justify-between">
            <span>Discount</span>
            <span className="tabular-nums">−{formatMoney(order.discountAmount)}</span>
          </span>
        )}
        <span className="flex justify-between text-base font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(order.total)}</span>
        </span>
        {order.vatRate !== null && (
          <span className="flex justify-between text-muted-foreground">
            <span>Includes VAT at {order.vatRate}%</span>
            <span className="tabular-nums">{formatMoney(order.vatAmount)}</span>
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1 border-t border-dashed pt-2">
        {order.payments.map((p) => (
          <span key={p.id} className="flex flex-col">
            <span className="flex justify-between">
              <span>{p.method === "cash" ? "Cash" : "Card"}</span>
              <span className="tabular-nums">
                {formatMoney(p.method === "cash" && p.amountTendered !== null ? p.amountTendered : p.amount)}
              </span>
            </span>
            {p.change !== null && p.change > 0 && (
              <span className="flex justify-between">
                <span>Change</span>
                <span className="tabular-nums">{formatMoney(p.change)}</span>
              </span>
            )}
            {p.refunds.map((r) => (
              <span key={r.id} className="flex justify-between">
                <span>Refund</span>
                <span className="tabular-nums">−{formatMoney(r.amount)}</span>
              </span>
            ))}
          </span>
        ))}
      </div>
      <p className="pt-2 text-center text-muted-foreground">{formatDateTime(order.createdAt)}</p>
    </div>
  )
}
