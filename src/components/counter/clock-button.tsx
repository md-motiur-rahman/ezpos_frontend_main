"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Clock } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, Spinner } from "@/components/common"
import { useCounter } from "@/components/counter/staff-session"
import { Button } from "@/components/ui/button"
import { clockIn, clockOut, listAttendance } from "@/lib/api/endpoints/back-office"
import { friendlyError, isApiError } from "@/lib/api/errors"
import { useConnectivity } from "@/lib/connectivity"

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })

/**
 * Clock in / out for whoever is signed in. Only works when the shop has the
 * rota switched on; otherwise the API says so and the button hides itself.
 */
export function ClockButton() {
  const { session, run } = useCounter()
  const queryClient = useQueryClient()
  const shopId = session!.staff.shopId
  const [pending, setPending] = useState(false)
  const [confirmOut, setConfirmOut] = useState(false)
  const key = ["counter", shopId, "clock"]

  const offline = useConnectivity() === "offline"
  const open = useQuery({
    // Keyed on connectivity too, so coming back online always re-checks.
    queryKey: [...key, offline ? "offline" : "online"],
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

  if (open.isError && isApiError(open.error, 400)) return null // rota is off for this shop
  if (offline) return null // can't check or clock without the server

  async function act(kind: "in" | "out") {
    setPending(true)
    try {
      const record = await run((token) => (kind === "in" ? clockIn(shopId, token) : clockOut(shopId, token)))
      await queryClient.invalidateQueries({ queryKey: key })
      await queryClient.invalidateQueries({ queryKey: ["counter", shopId, "rota"] })
      toast.success(kind === "in" ? `Clocked in at ${time(record.clockedInAt)}` : `Clocked out at ${time(record.clockedOutAt!)}`)
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  const onShift = open.data != null
  return (
    <>
      <Button
        variant={onShift ? "outline" : "default"}
        disabled={pending || open.isPending}
        onClick={() => (onShift ? setConfirmOut(true) : act("in"))}
        aria-label={onShift ? `On shift since ${time(open.data!.clockedInAt)} — clock out` : "Clock in"}
      >
        {pending ? <Spinner /> : <Clock />}
        <span className="hidden lg:inline">{onShift ? `In since ${time(open.data!.clockedInAt)}` : "Clock in"}</span>
      </Button>
      <ConfirmDialog
        open={confirmOut}
        onOpenChange={setConfirmOut}
        title="Clock out?"
        description={onShift ? `You clocked in at ${time(open.data!.clockedInAt)}.` : ""}
        confirmLabel="Clock out"
        onConfirm={() => act("out")}
      />
    </>
  )
}
