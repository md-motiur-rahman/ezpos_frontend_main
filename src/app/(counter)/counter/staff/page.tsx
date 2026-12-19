"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, RotateCcw } from "lucide-react"
import { useState } from "react"

import { ConfirmDialog, EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { CounterPage } from "@/components/counter/counter-page"
import { useCounter } from "@/components/counter/staff-session"
import { PinReveal } from "@/components/staff/pin-reveal"
import { StaffDialog } from "@/components/staff/staff-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getReceiptInfo } from "@/lib/api/endpoints/counter"
import { createStaff, listStaff, resetStaffPin } from "@/lib/api/endpoints/staff"
import type { Staff, StaffCreated } from "@/lib/api/types"
import { ROLE_LABELS, ROLE_RANK, STAFF_ROLES } from "@/lib/constants"
import { ck } from "@/lib/query-keys"

/**
 * Managers (anyone with manage_staff) add people and reset forgotten PINs here,
 * for people strictly below their own rank — the API's rule, mirrored so the
 * controls only show where they'll work. Editing roles and permissions stays
 * on the owner's dashboard.
 */
function StaffTeam() {
  const { session, run } = useCounter()
  const queryClient = useQueryClient()
  const shopId = session!.staff.shopId
  const myRank = ROLE_RANK[session!.staff.role]
  const key = ["counter", shopId, "staff"]
  const staff = useQuery({ queryKey: key, queryFn: () => run((token) => listStaff(shopId, token)) })
  const shop = useQuery({
    queryKey: ck.receiptInfo(shopId),
    queryFn: () => run((token) => getReceiptInfo(token, shopId)),
    staleTime: Infinity,
  })
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState<Staff | null>(null)
  const [revealed, setRevealed] = useState<{ staff: StaffCreated; reset: boolean } | null>(null)

  const below = STAFF_ROLES.filter((r) => ROLE_RANK[r] < myRank)
  const canReset = (member: Staff) => ROLE_RANK[member.role] < myRank

  return (
    <div className="flex flex-col gap-4">
      {below.length > 0 && (
        <div>
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add staff
          </Button>
        </div>
      )}
      {staff.isPending && <LoadingRows />}
      {staff.isError && <ErrorState error={staff.error} onRetry={() => staff.refetch()} />}
      {staff.data?.length === 0 && <EmptyState title="No staff yet" />}
      {staff.data && staff.data.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {staff.data.map((member) => (
            <li key={member.id} className="flex min-h-14 items-center gap-3 p-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{member.fullName}</span>
                  <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
                </span>
                <span className="text-sm text-muted-foreground">
                  Staff ID <span className="font-mono tabular-nums text-foreground">{member.staffIdCode}</span>
                </span>
              </div>
              {canReset(member) && (
                <Button variant="outline" onClick={() => setResetting(member)}>
                  <RotateCcw /> Reset PIN
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <StaffDialog
        open={adding}
        initial={null}
        roles={below}
        onClose={() => setAdding(false)}
        onSubmit={async (values) => {
          const created = await run((token) => createStaff(shopId, values, token))
          setAdding(false)
          setRevealed({ staff: created, reset: false })
          await queryClient.invalidateQueries({ queryKey: key })
        }}
      />
      <ConfirmDialog
        open={resetting !== null}
        onOpenChange={(open) => !open && setResetting(null)}
        title={`Reset ${resetting?.fullName}'s PIN?`}
        description="They get a new PIN, shown once so you can print it. Their old PIN stops working and they're signed out of the till."
        confirmLabel="Reset PIN"
        onConfirm={async () => {
          if (!resetting) return
          const updated = await run((token) => resetStaffPin(shopId, resetting.id, token))
          setRevealed({ staff: updated, reset: true })
        }}
      />
      <PinReveal
        staff={revealed?.staff ?? null}
        reset={revealed?.reset}
        shopName={shop.data?.name}
        onDone={() => setRevealed(null)}
      />
    </div>
  )
}

export default function CounterStaffPage() {
  return (
    <CounterPage title="Staff" needs="manage_staff">
      <StaffTeam />
    </CounterPage>
  )
}
