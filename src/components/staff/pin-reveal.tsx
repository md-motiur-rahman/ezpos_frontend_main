"use client"

import { Copy, ShieldAlert } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { StaffCreated } from "@/lib/api/types"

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
 * The ONLY time a staff PIN is ever shown — the API never returns it again.
 * It can't be dismissed by clicking outside; the owner has to confirm.
 */
export function PinReveal({ staff, onDone }: { staff: StaffCreated | null; onDone: () => void }) {
  return (
    <Dialog open={staff !== null} onOpenChange={() => undefined} disablePointerDismissal>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{staff?.fullName} can now sign in</DialogTitle>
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
            Write the PIN down or hand it over now. You won&apos;t be able to see it again — a lost PIN means
            adding the person again.
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button size="lg" className="w-full" onClick={onDone}>
            I&apos;ve saved the PIN
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
