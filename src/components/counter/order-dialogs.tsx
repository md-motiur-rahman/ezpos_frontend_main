"use client"

import { Loader2 } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { DiscountInput } from "@/lib/api/endpoints/counter"
import { friendlyError } from "@/lib/api/errors"
import type { Discount } from "@/lib/api/types"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

function Toggle({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-12 flex-1 items-center justify-center rounded-xl border px-3 font-medium",
        selected ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
      )}
    >
      {children}
    </button>
  )
}

/**
 * Callers clear what a dialog is about the moment it closes, which would flip
 * its text mid fade-out. Show what it said when it opened until it's gone.
 */
function useWhileOpen<T>(open: boolean, live: T): T {
  const [wasOpen, setWasOpen] = useState(open)
  const [snapshot, setSnapshot] = useState(live)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSnapshot(live)
  }
  return open ? live : snapshot
}

// --- discount ---------------------------------------------------------------

export function DiscountDialog({
  open,
  title,
  current,
  onClose,
  onSubmit,
}: {
  open: boolean
  title: string
  current: Discount | null
  onClose: () => void
  onSubmit: (input: DiscountInput) => Promise<unknown>
}) {
  const shown = useWhileOpen(open, { title })
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown.title}</DialogTitle>
        </DialogHeader>
        {open && <DiscountForm current={current} onClose={onClose} onSubmit={onSubmit} />}
      </DialogContent>
    </Dialog>
  )
}

function DiscountForm({
  current,
  onClose,
  onSubmit,
}: {
  current: Discount | null
  onClose: () => void
  onSubmit: (input: DiscountInput) => Promise<unknown>
}) {
  const [type, setType] = useState<"percentage" | "fixed">(current?.type ?? "percentage")
  const [value, setValue] = useState(current ? String(current.value) : "")
  const [reason, setReason] = useState(current?.reason ?? "")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const n = Number(value)
  const valid =
    /^\d+(\.\d{1,2})?$/.test(value.trim()) && n > 0 && (type === "fixed" || n <= 100)

  async function submit(input: DiscountInput) {
    setPending(true)
    setError(null)
    try {
      await onSubmit(input)
      onClose()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Toggle selected={type === "percentage"} onClick={() => setType("percentage")}>
          Percent off
        </Toggle>
        <Toggle selected={type === "fixed"} onClick={() => setType("fixed")}>
          Amount off
        </Toggle>
      </div>
      {type === "percentage" && (
        <div className="flex gap-2">
          {["10", "20", "50", "100"].map((p) => (
            <Toggle key={p} selected={value === p} onClick={() => setValue(p)}>
              {p}%
            </Toggle>
          ))}
        </div>
      )}
      <label className="flex flex-col gap-2 text-sm font-medium">
        {type === "percentage" ? "Percent" : "Amount (£)"}
        <Input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Reason (optional)
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. staff meal, loyalty" />
      </label>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        {current && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => submit({ discountType: null, discountValue: null })}
          >
            Remove discount
          </Button>
        )}
        <Button
          disabled={!valid || pending}
          onClick={() =>
            submit({ discountType: type, discountValue: n, ...(reason.trim() ? { reason: reason.trim() } : {}) })
          }
        >
          {pending && <Loader2 className="animate-spin" />}
          Apply discount
        </Button>
      </DialogFooter>
    </div>
  )
}

// --- cancel order / void line: "was it made?" is always asked ----------------

export function PrepDialog({
  open,
  title,
  description,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  onClose: () => void
  onConfirm: (input: { wasPrepped: boolean; reason?: string }) => Promise<unknown>
}) {
  const shown = useWhileOpen(open, { title, description })
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown.title}</DialogTitle>
          <DialogDescription>{shown.description}</DialogDescription>
        </DialogHeader>
        {open && <PrepForm confirmLabel={confirmLabel} onClose={onClose} onConfirm={onConfirm} />}
      </DialogContent>
    </Dialog>
  )
}

function PrepForm({
  confirmLabel,
  onClose,
  onConfirm,
}: {
  confirmLabel: string
  onClose: () => void
  onConfirm: (input: { wasPrepped: boolean; reason?: string }) => Promise<unknown>
}) {
  const [wasPrepped, setWasPrepped] = useState<boolean | null>(null)
  const [reason, setReason] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    if (wasPrepped === null) return
    setPending(true)
    setError(null)
    try {
      await onConfirm({ wasPrepped, ...(reason.trim() ? { reason: reason.trim() } : {}) })
      onClose()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Was any of it already made?</legend>
        <div className="flex gap-2">
          <Toggle selected={wasPrepped === true} onClick={() => setWasPrepped(true)}>
            Yes, it was made
          </Toggle>
          <Toggle selected={wasPrepped === false} onClick={() => setWasPrepped(false)}>
            No, not yet
          </Toggle>
        </div>
      </fieldset>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Reason (optional)
        <Input value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <p className="text-sm text-muted-foreground">This can&apos;t be undone.</p>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Keep it
        </Button>
        <Button variant="destructive" disabled={wasPrepped === null || pending} onClick={confirm}>
          {pending && <Loader2 className="animate-spin" />}
          {confirmLabel}
        </Button>
      </DialogFooter>
    </div>
  )
}

// --- refund ----------------------------------------------------------------

export function RefundDialog({
  open,
  method,
  refundable,
  onClose,
  onConfirm,
}: {
  open: boolean
  method: "cash" | "card"
  refundable: number
  onClose: () => void
  onConfirm: (input: { amount: number; reason?: string }) => Promise<unknown>
}) {
  const shown = useWhileOpen(open, { method, refundable })
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Refund this {shown.method} payment</DialogTitle>
          <DialogDescription>
            Up to {formatMoney(shown.refundable)} can still be refunded. It goes back the same way it was paid.
          </DialogDescription>
        </DialogHeader>
        {open && <RefundForm refundable={refundable} onClose={onClose} onConfirm={onConfirm} />}
      </DialogContent>
    </Dialog>
  )
}

function RefundForm({
  refundable,
  onClose,
  onConfirm,
}: {
  refundable: number
  onClose: () => void
  onConfirm: (input: { amount: number; reason?: string }) => Promise<unknown>
}) {
  const [amount, setAmount] = useState(refundable.toFixed(2))
  const [reason, setReason] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const n = Number(amount)
  const valid = /^\d+(\.\d{1,2})?$/.test(amount.trim()) && n > 0 && Math.round(n * 100) <= Math.round(refundable * 100)

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      await onConfirm({ amount: n, ...(reason.trim() ? { reason: reason.trim() } : {}) })
      onClose()
    } catch (err) {
      setError(friendlyError(err, "payment"))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium">
        Amount (£)
        <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Reason (optional)
        <Input value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <p className="text-sm text-muted-foreground">Refunds can&apos;t be undone.</p>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button variant="destructive" disabled={!valid || pending} onClick={confirm}>
          {pending && <Loader2 className="animate-spin" />}
          Refund {valid ? formatMoney(n) : ""}
        </Button>
      </DialogFooter>
    </div>
  )
}
