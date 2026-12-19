"use client"

import { Copy, Printer, ShieldAlert } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { StaffCreated } from "@/lib/api/types"
import { ROLE_LABELS } from "@/lib/constants"

function CopyValue({ label, value }: { label: string; value: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied`)
    } catch {
      toast.error("Couldn't copy — select the number and copy it manually")
    }
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-2xl font-semibold tracking-widest tabular-nums select-all">{value}</span>
        <Button variant="outline" size="icon" aria-label={`Copy ${label}`} onClick={copy}>
          <Copy />
        </Button>
      </div>
    </div>
  )
}

/**
 * A small slip to hand to the person. Built from text nodes (never HTML
 * strings) so a staff name can't inject markup into the print window.
 */
function printSlip(staff: StaffCreated, shopName?: string) {
  const win = window.open("", "_blank", "width=420,height=560")
  if (!win) {
    toast.error("Allow pop-ups for this site to print the slip")
    return
  }
  const doc = win.document
  doc.title = `EzPOS sign-in — ${staff.fullName}`
  const style = doc.createElement("style")
  style.textContent = `
    body { font-family: system-ui, sans-serif; margin: 24px; color: #000; background: #fff; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    p { margin: 0 0 16px; color: #333; }
    .row { border: 1px solid #000; border-radius: 8px; padding: 12px; margin-bottom: 12px; }
    .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
    .value { font: 600 28px ui-monospace, monospace; letter-spacing: 0.2em; }
    .note { font-size: 12px; }`
  doc.head.append(style)
  const add = (tag: string, text: string, className?: string, parent: HTMLElement = doc.body) => {
    const el = doc.createElement(tag)
    el.textContent = text
    if (className) el.className = className
    parent.append(el)
    return el
  }
  add("h1", staff.fullName)
  add("p", [ROLE_LABELS[staff.role], shopName].filter(Boolean).join(" · "))
  for (const [label, value] of [
    ["Staff ID", staff.staffIdCode],
    ["PIN", staff.pin],
  ]) {
    const row = add("div", "", "row")
    add("div", label, "label", row)
    add("div", value, "value", row)
  }
  add("p", "Sign in on the shop's till with these. Keep your PIN private. If you forget it, ask a manager to reset it.", "note")
  // Close after printing, not right after print(): Safari's print() doesn't block.
  win.onafterprint = () => win.close()
  win.focus()
  win.print()
}

/**
 * The only time this PIN is shown — the API stores PINs one-way and never
 * returns them. A forgotten PIN is reset, not looked up. It can't be
 * dismissed by clicking outside; the owner/manager has to confirm.
 */
export function PinReveal({
  staff,
  shopName,
  reset = false,
  onDone,
}: {
  staff: StaffCreated | null
  shopName?: string
  /** Wording for a reset rather than a new person. */
  reset?: boolean
  onDone: () => void
}) {
  return (
    <Dialog open={staff !== null} onOpenChange={() => undefined} disablePointerDismissal>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{reset ? `New PIN for ${staff?.fullName}` : `${staff?.fullName} can now sign in`}</DialogTitle>
          <DialogDescription>They use these two numbers to sign in on the shop&apos;s till.</DialogDescription>
        </DialogHeader>
        {staff && (
          <div className="flex flex-col gap-3">
            <CopyValue label="Staff ID" value={staff.staffIdCode} />
            <CopyValue label="PIN" value={staff.pin} />
          </div>
        )}
        <Alert variant="destructive">
          <ShieldAlert />
          <AlertDescription>
            Print it or hand it over now — you won&apos;t be able to see it again. If it&apos;s forgotten, use
            Reset PIN on the staff list.
            {reset && " Their old PIN no longer works."}
          </AlertDescription>
        </Alert>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button size="lg" variant="outline" className="w-full" onClick={() => staff && printSlip(staff, shopName)}>
            <Printer /> Print sign-in slip
          </Button>
          <Button size="lg" className="w-full" onClick={onDone}>
            I&apos;ve saved the PIN
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
