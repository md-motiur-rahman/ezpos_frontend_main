"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { KeyRound, Pencil, Plus, RotateCcw, UserMinus } from "lucide-react"
import { useParams } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/common"
import { PermissionsSheet } from "@/components/staff/permissions-sheet"
import { PinReveal } from "@/components/staff/pin-reveal"
import { StaffDialog, type StaffValues } from "@/components/staff/staff-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getShop } from "@/lib/api/endpoints/shops"
import {
  createStaff,
  deactivateStaff,
  getPermissionAuditLog,
  listStaff,
  resetStaffPin,
  updateStaff,
} from "@/lib/api/endpoints/staff"
import type { Staff, StaffCreated } from "@/lib/api/types"
import { PERMISSION_LABELS, ROLE_LABELS } from "@/lib/constants"
import { formatDateTime } from "@/lib/format"
import { buildPatch } from "@/lib/forms"
import { qk } from "@/lib/query-keys"

function AuditLog({ shopId, staff }: { shopId: string; staff: Staff[] }) {
  const log = useQuery({ queryKey: qk.auditLog(shopId), queryFn: () => getPermissionAuditLog(shopId, 100) })
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.fullName ?? "Former staff member"

  if (log.isPending) return <LoadingRows />
  if (log.isError) return <ErrorState error={log.error} onRetry={() => log.refetch()} />
  if (log.data.length === 0) {
    return <EmptyState title="No permission changes yet" description="Extra permissions you grant or remove show up here." />
  }
  return (
    <ul className="flex flex-col divide-y rounded-xl border">
      {log.data.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-1 p-4">
          <span>
            <span className="font-medium">{nameOf(entry.staffId)}</span> — {PERMISSION_LABELS[entry.permission].label}
          </span>
          <span className="text-sm text-muted-foreground">
            Granted {formatDateTime(entry.grantedAt)}
            {entry.revokedAt && ` · Removed ${formatDateTime(entry.revokedAt)}`}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default function StaffPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const queryClient = useQueryClient()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  const staff = useQuery({ queryKey: qk.staff(shopId), queryFn: () => listStaff(shopId) })

  const [dialog, setDialog] = useState<{ open: boolean; editing: Staff | null }>({ open: false, editing: null })
  const [revealed, setRevealed] = useState<{ staff: StaffCreated; reset: boolean } | null>(null)
  const [resetting, setResetting] = useState<Staff | null>(null)
  const [permissionsFor, setPermissionsFor] = useState<Staff | null>(null)
  const [deactivating, setDeactivating] = useState<Staff | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.staff(shopId) })
  const deactivate = useMutation({
    mutationFn: (member: Staff) => deactivateStaff(shopId, member.id),
    onSuccess: () => {
      toast.success("Staff member deactivated")
      refresh()
    },
  })

  return (
    <>
      <PageHeader
        title="Staff"
        description={shop.data ? `People who work at ${shop.data.name}.` : undefined}
        actions={
          <Button onClick={() => setDialog({ open: true, editing: null })}>
            <Plus /> Add staff
          </Button>
        }
      />

      <Tabs defaultValue="team">
        <TabsList>
          <TabsTrigger value="team">Team</TabsTrigger>
          <TabsTrigger value="history">Permission history</TabsTrigger>
        </TabsList>

        <TabsContent value="team" className="pt-4">
          {staff.isPending && <LoadingRows />}
          {staff.isError && <ErrorState error={staff.error} onRetry={() => staff.refetch()} />}
          {staff.data?.length === 0 && (
            <EmptyState
              title="No staff yet"
              description="Add the people who'll use the till. Each gets a staff ID and PIN."
              action={<Button onClick={() => setDialog({ open: true, editing: null })}>Add staff</Button>}
            />
          )}
          {staff.data && staff.data.length > 0 && (
            <ul className="flex flex-col divide-y rounded-xl border">
              {staff.data.map((member) => (
                <li key={member.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{member.fullName}</span>
                      <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      Staff ID <span className="font-mono tabular-nums text-foreground">{member.staffIdCode}</span>
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="outline" onClick={() => setPermissionsFor(member)} aria-label={`Permissions for ${member.fullName}`}>
                      <KeyRound /> Permissions
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Reset PIN for ${member.fullName}`} onClick={() => setResetting(member)}>
                      <RotateCcw />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Edit ${member.fullName}`} onClick={() => setDialog({ open: true, editing: member })}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Deactivate ${member.fullName}`} onClick={() => setDeactivating(member)}>
                      <UserMinus />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          <AuditLog shopId={shopId} staff={staff.data ?? []} />
        </TabsContent>
      </Tabs>

      <StaffDialog
        open={dialog.open}
        initial={dialog.editing}
        onClose={() => setDialog({ open: false, editing: null })}
        onSubmit={async (values) => {
          if (dialog.editing) {
            const patch = buildPatch({ fullName: dialog.editing.fullName, role: dialog.editing.role }, values)
            if (Object.keys(patch).length > 0) {
              await updateStaff(shopId, dialog.editing.id, patch as Partial<StaffValues>)
              toast.success("Staff member updated")
            }
          } else {
            const created = await createStaff(shopId, values)
            setRevealed({ staff: created, reset: false })
          }
          setDialog({ open: false, editing: null })
          await refresh()
        }}
      />

      <PinReveal
        staff={revealed?.staff ?? null}
        reset={revealed?.reset}
        shopName={shop.data?.name}
        onDone={() => setRevealed(null)}
      />
      <ConfirmDialog
        open={resetting !== null}
        onOpenChange={(open) => !open && setResetting(null)}
        title={`Reset ${resetting?.fullName}'s PIN?`}
        description="They get a new PIN, shown once so you can print it. Their old PIN stops working and they're signed out of the till."
        confirmLabel="Reset PIN"
        onConfirm={async () => {
          if (!resetting) return
          const updated = await resetStaffPin(shopId, resetting.id)
          setRevealed({ staff: updated, reset: true })
        }}
      />
      <PermissionsSheet staff={permissionsFor} shopId={shopId} onClose={() => setPermissionsFor(null)} />
      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(open) => !open && setDeactivating(null)}
        title={`Deactivate ${deactivating?.fullName}?`}
        description="They won't be able to sign in any more. Their past orders and records are kept."
        confirmLabel="Deactivate"
        destructive
        onConfirm={() => deactivating && deactivate.mutateAsync(deactivating)}
      />
    </>
  )
}
