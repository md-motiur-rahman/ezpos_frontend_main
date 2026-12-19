"use client"

import { Banknote, CloudOff, Printer } from "lucide-react"
import { useState } from "react"

import { Keypad } from "@/components/counter/keypad"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { ReceiptInfo } from "@/lib/api/types"
import { formatDateTime, formatMoney } from "@/lib/format"
import type { QueuedSale } from "@/lib/offline-queue"

/** Cash only: a card can't be authorised without the server. Digits fill from the pence end. */
function CashForm({ total, onTake }: { total: number; onTake: (tendered: number) => void }) {
  const totalPence = Math.round(total * 100)
  const [pence, setPence] = useState(String(totalPence))
  const tendered = Number(pence || "0") / 100
  const enough = Math.round(tendered * 100) >= totalPence
  const quick = [5, 10, 20, 50].filter((n) => n * 100 >= totalPence)

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-sm text-muted-foreground">Cash given</span>
        <span className="text-4xl font-semibold tabular-nums">{formatMoney(tendered)}</span>
        {enough && tendered > total && (
          <span className="text-muted-foreground">Change {formatMoney((Math.round(tendered * 100) - totalPence) / 100)}</span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Button variant="outline" size="lg" onClick={() => setPence(String(totalPence))}>
          Exact
        </Button>
        {quick.map((n) => (
          <Button key={n} variant="outline" size="lg" onClick={() => setPence(String(n * 100))}>
            £{n}
          </Button>
        ))}
      </div>
      <Keypad
        onDigit={(d) => setPence((p) => (p.length >= 7 ? p : (p === "0" ? "" : p) + d))}
        onBackspace={() => setPence((p) => p.slice(0, -1))}
        leftKey={{ label: "Clear", onPress: () => setPence("") }}
      />
      {!enough && <p className="text-sm text-muted-foreground">Offline sales must be paid in full.</p>}
      <Button size="lg" className="mt-auto" disabled={!enough} onClick={() => onTake(tendered)}>
        <Banknote /> Take {formatMoney(tendered)} cash
      </Button>
    </div>
  )
}

export function OfflineCashSheet({
  open,
  total,
  onClose,
  onTake,
}: {
  open: boolean
  total: number
  onClose: () => void
  onTake: (tendered: number) => void
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="p-4">
          <SheetTitle className="flex items-center gap-2 text-xl">
            <CloudOff className="size-5" /> Cash sale (offline)
          </SheetTitle>
          <SheetDescription>Total {formatMoney(total)}. Saved on this tablet and sent when the connection is back.</SheetDescription>
        </SheetHeader>
        {open && <CashForm key={total} total={total} onTake={onTake} />}
      </SheetContent>
    </Sheet>
  )
}

/** A printable receipt for a sale that hasn't reached the server yet. */
export function OfflineReceiptDialog({
  sale,
  shop,
  onClose,
}: {
  sale: QueuedSale | null
  shop?: ReceiptInfo
  onClose: () => void
}) {
  return (
    <Dialog open={sale !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Paid — saved offline</DialogTitle>
        </DialogHeader>
        {sale && (
          <>
            {sale.display.change > 0 && (
              <div className="rounded-xl border-2 border-primary p-4 text-center">
                <p className="text-sm text-muted-foreground">Change to give</p>
                <p className="text-4xl font-semibold tabular-nums">{formatMoney(sale.display.change)}</p>
              </div>
            )}
            <div className="receipt mx-auto flex w-full max-w-sm flex-col gap-3 font-mono text-sm">
              {shop && (
                <div className="text-center">
                  <p className="text-base font-semibold">{shop.name}</p>
                  <p>{[shop.addressLine1, shop.addressLine2, shop.city, shop.postcode].filter(Boolean).join(", ")}</p>
                </div>
              )}
              <ul className="flex flex-col gap-2 border-y border-dashed py-2">
                {sale.display.lines.map((l, i) => (
                  <li key={i} className="flex flex-col">
                    <span className="flex justify-between gap-3">
                      <span>
                        {l.quantity} × {l.name}
                      </span>
                      <span className="tabular-nums">{formatMoney(l.total)}</span>
                    </span>
                    {l.detail && <span className="pl-4 text-muted-foreground">{l.detail}</span>}
                  </li>
                ))}
              </ul>
              <span className="flex justify-between text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(sale.display.total)}</span>
              </span>
              <span className="flex justify-between">
                <span>Cash</span>
                <span className="tabular-nums">{formatMoney(sale.display.tendered)}</span>
              </span>
              <span className="flex justify-between">
                <span>Change</span>
                <span className="tabular-nums">{formatMoney(sale.display.change)}</span>
              </span>
              <p className="pt-2 text-center text-muted-foreground">
                {formatDateTime(sale.payload.occurredAt)} · taken offline
              </p>
            </div>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
          <Button onClick={onClose}>New order</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
