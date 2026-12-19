"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Clock, LogOut } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, FullPageSpinner, Spinner } from "@/components/common"
import { useCounter } from "@/components/counter/staff-session"
import { Button } from "@/components/ui/button"
import { clockIn, clockOut, listAttendance } from "@/lib/api/endpoints/back-office"
import { friendlyError, isApiError } from "@/lib/api/errors"
import { useConnectivity } from "@/lib/connectivity"

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })

export const shiftKey = (shopId: string) => ["counter", shopId, "clock"]

/**
 * Whether the signed-in staff member is on shift. Only meaningful when the
 * shop has the rota on — otherwise the API answers 400 and `rotaOff` is true.
 * Offline it can't be checked, so `offline` is true and nothing is gated:
 * offline sales sync without a clock check (the API exempts them).
 */
export function useShift() {
  const { session, run } = useCounter()
  const queryClient = useQueryClient()
  const shopId = session!.staff.shopId
  const offline = useConnectivity() === "offline"
  const open = useQuery({
    // Keyed on connectivity too, so coming back online always re-checks.
    queryKey: [...shiftKey(shopId), offline ? "offline" : "online"],
    enabled: !offline,
    queryFn: () =>
      run(async (token) => {
        const now = Date.now()
        // Without manage_rota the API returns only your own records.
        const records = await listAttendance(shopId, new Date(now - 36 * 3_600_000), new Date(now + 60_000), token)
        return records.find((r) => r.staffId === session!.staff.id && r.clockedOutAt === null) ?? null
      }),
    retry: false,
  })

  const rotaOff = open.isError && isApiError(open.error, 400)
  async function act(kind: "in" | "out") {
    const record = await run((token) => (kind === "in" ? clockIn(shopId, token) : clockOut(shopId, token)))
    await queryClient.invalidateQueries({ queryKey: shiftKey(shopId) })
    await queryClient.invalidateQueries({ queryKey: ["counter", shopId, "rota"] })
    return record
  }

  return {
    offline,
    rotaOff,
    loading: open.isPending && !offline,
    onShift: open.data ?? null,
    clockIn: () => act("in"),
    clockOut: () => act("out"),
  }
}

/** Clock in, straight from the gate in front of the till. */
function ClockInButton({ big }: { big?: boolean }) {
  const shift = useShift()
  const [pending, setPending] = useState(false)
  return (
    <Button
      size={big ? "lg" : "default"}
      disabled={pending || shift.loading}
      onClick={async () => {
        setPending(true)
        try {
          const record = await shift.clockIn()
          toast.success(`Clocked in at ${time(record.clockedInAt)}`)
        } catch (err) {
          toast.error(friendlyError(err))
        } finally {
          setPending(false)
        }
      }}
    >
      {pending ? <Spinner /> : <Clock />}
      <span className={big ? undefined : "hidden lg:inline"}>Clock in</span>
    </Button>
  )
}

/**
 * Header control. Off shift: "Clock in". On shift: "Clock out", which ends the
 * shift AND signs out — unlike "Lock", which only switches user so a shared
 * till doesn't clock everyone out. Hidden when the rota is off or offline.
 */
export function ClockButton() {
  const { signOut } = useCounter()
  const shift = useShift()
  const [confirmOut, setConfirmOut] = useState(false)

  if (shift.rotaOff || shift.offline) return null
  if (!shift.onShift) return <ClockInButton />

  const since = time(shift.onShift.clockedInAt)
  return (
    <>
      <Button variant="outline" onClick={() => setConfirmOut(true)} aria-label={`On shift since ${since} — clock out and sign out`}>
        <LogOut />
        <span className="hidden lg:inline">Clock out</span>
      </Button>
      <ConfirmDialog
        open={confirmOut}
        onOpenChange={setConfirmOut}
        title="Clock out and sign out?"
        description={`You clocked in at ${since}. This ends your shift and locks the till. To hand over to someone without ending your shift, use Lock instead.`}
        confirmLabel="Clock out"
        onConfirm={async () => {
          const record = await shift.clockOut()
          toast.success(`Clocked out at ${time(record.clockedOutAt!)}`)
          await signOut()
        }}
      />
    </>
  )
}

/**
 * In front of the till and orders: with the rota on, you must be clocked in
 * to serve. The API refuses till changes otherwise (409), so this only saves
 * people from finding out mid-sale.
 */
export function ShiftGate({ children }: { children: React.ReactNode }) {
  const { session } = useCounter()
  const shift = useShift()
  if (shift.offline || shift.rotaOff || shift.onShift) return children
  if (shift.loading) return <FullPageSpinner />
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <Clock className="size-12 text-muted-foreground" />
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">Clock in to start serving</h2>
        <p className="text-muted-foreground">
          {session!.staff.fullName}, you need to be on shift to use the till.
        </p>
      </div>
      <ClockInButton big />
    </div>
  )
}
