"use client"

import { Banknote, CreditCard, Loader2 } from "lucide-react"
import { useState } from "react"

import { Keypad } from "@/components/counter/keypad"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { PaymentInput } from "@/lib/api/endpoints/counter"
import { friendlyError, isApiError } from "@/lib/api/errors"
import type { Order } from "@/lib/api/types"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

// Cash is typed like a cash register: digits fill from the pence end, so
// "1", "0", "5", "0" reads £10.50. Split payments are simply paying an
// amount below the balance, then paying again.

function PaymentForm({
  order,
  onPay,
}: {
  order: Order
  onPay: (input: PaymentInput) => Promise<Order>
}) {
  const [method, setMethod] = useState<"cash" | "card">("cash")
  const [cashPence, setCashPence] = useState(String(Math.round(order.balanceDue * 100)))
  const [cardAmount, setCardAmount] = useState(order.balanceDue.toFixed(2))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const tendered = Number(cashPence || "0") / 100
  const card = Number(cardAmount)
  const cardValid =
    /^\d+(\.\d{1,2})?$/.test(cardAmount.trim()) && card > 0 && Math.round(card * 100) <= Math.round(order.balanceDue * 100)

  async function pay() {
    setPending(true)
    setError(null)
    try {
      await onPay(method === "cash" ? { method: "cash", amountTendered: tendered } : { method: "card", amount: card })
    } catch (err) {
      setError(isApiError(err, 402) ? "The card was declined. Try again or take another payment." : friendlyError(err, "payment"))
    } finally {
      setPending(false)
    }
  }

  const quick = [5, 10, 20, 50].filter((n) => n * 100 >= Math.round(order.balanceDue * 100))

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
      <div className="grid grid-cols-2 gap-2">
        {(["cash", "card"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={method === m}
            onClick={() => setMethod(m)}
            className={cn(
              "flex min-h-14 items-center justify-center gap-2 rounded-xl border text-base font-semibold",
              method === m ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            )}
          >
            {m === "cash" ? <Banknote className="size-5" /> : <CreditCard className="size-5" />}
            {m === "cash" ? "Cash" : "Card"}
          </button>
        ))}
      </div>

      {method === "cash" ? (
        <>
          <div className="flex flex-col items-center gap-1">
            <span className="text-sm text-muted-foreground">Cash given</span>
            <span className="text-4xl font-semibold tabular-nums">{formatMoney(tendered)}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            <Button variant="outline" size="lg" onClick={() => setCashPence(String(Math.round(order.balanceDue * 100)))}>
              Exact
            </Button>
            {quick.map((n) => (
              <Button key={n} variant="outline" size="lg" onClick={() => setCashPence(String(n * 100))}>
                £{n}
              </Button>
            ))}
          </div>
          <Keypad
            onDigit={(d) => setCashPence((p) => (p.length >= 7 ? p : (p === "0" ? "" : p) + d))}
            onBackspace={() => setCashPence((p) => p.slice(0, -1))}
            leftKey={{ label: "Clear", onPress: () => setCashPence("") }}
            disabled={pending}
          />
          <p className="text-sm text-muted-foreground">
            Less than the balance takes part of the payment — you can pay the rest another way.
          </p>
        </>
      ) : (
        <label className="flex flex-col gap-2 text-sm font-medium">
          Amount to charge (£)
          <Input value={cardAmount} onChange={(e) => setCardAmount(e.target.value)} inputMode="decimal" className="text-lg" />
          <span className="font-normal text-muted-foreground">
            Up to {formatMoney(order.balanceDue)}. Charge less to split the bill.
          </span>
        </label>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button
        size="lg"
        className="mt-auto"
        disabled={pending || (method === "cash" ? tendered <= 0 : !cardValid)}
        onClick={pay}
      >
        {pending && <Loader2 className="animate-spin" />}
        {method === "cash" ? `Take ${formatMoney(tendered)} cash` : `Charge ${cardValid ? formatMoney(card) : "card"}`}
      </Button>
    </div>
  )
}

export function PaymentSheet({
  order,
  open,
  onClose,
  onPay,
}: {
  order: Order
  open: boolean
  onClose: () => void
  onPay: (input: PaymentInput) => Promise<Order>
}) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="p-4">
          <SheetTitle className="text-xl">Take payment</SheetTitle>
          <SheetDescription>Balance due {formatMoney(order.balanceDue)}</SheetDescription>
        </SheetHeader>
        {open && <PaymentForm key={order.balanceDue} order={order} onPay={onPay} />}
      </SheetContent>
    </Sheet>
  )
}
