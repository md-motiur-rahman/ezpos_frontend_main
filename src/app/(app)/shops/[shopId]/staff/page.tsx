"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { KeyRound, Pencil, Plus, UserMinus } from "lucide-react"
import { useParams } from "next/navigation"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { ConfirmDialog, EmptyState, ErrorState, LoadingRows, PageHeader, SelectField, Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { PermissionsSheet } from "@/components/staff/permissions-sheet"
import { PinReveal } from "@/components/staff/pin-reveal"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getShop } from "@/lib/api/endpoints/shops"
import { createStaff, deactivateStaff, getPermissionAuditLog, listStaff, updateStaff } from "@/lib/api/endpoints/staff"
import { friendlyError } from "@/lib/api/errors"
import type { Staff, StaffCreated } from "@/lib/api/types"
import { PERMISSION_LABELS, ROLE_LABELS, STAFF_ROLES, type StaffRole } from "@/lib/constants"
import { formatDateTime } from "@/lib/format"
import { buildPatch } from "@/lib/forms"
import { qk } from "@/lib/query-keys"

const staffSchema = z.object({
  fullName: z.string().trim().min(1, "Enter their name"),
  role: z.enum(STAFF_ROLES as [StaffRole, ...StaffRole[]], { message: "Choose a role" }),
})
type StaffValues = z.infer<typeof staffSchema>

const ROLE_OPTIONS = STAFF_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))

function StaffDialog({
  open,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean
  initial: Staff | null
  onClose: () => void
  onSubmit: (values: StaffValues) => Promise<unknown>
}) {
  const [error, setError] = useState<string | null>(null)
  const form = useForm<StaffValues>({
    resolver: zodResolver(staffSchema),
    values: { fullName: initial?.fullName ?? "", role: initial?.role ?? "server" },
  })
  const { errors, isSubmitting } = form.formState

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setError(null)
          onClose()
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.fullName}` : "Add a staff member"}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={form.handleSubmit(async (values) => {
            setError(null)
            try {
              await onSubmit(values)
            } catch (err) {
              setError(friendlyError(err, "billing"))
            }
          })}
        >
          <FormRow id="staff-name" label="Full name" error={errors.fullName}>
            <Input id="staff-name" autoComplete="off" {...form.register("fullName")} />
          </FormRow>
          <FormRow id="staff-role" label="Role" error={errors.role}>
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <SelectField id="staff-role" value={field.value} onChange={field.onChange} options={ROLE_OPTIONS} />
              )}
            />
          </FormRow>
          <FormError message={error} />
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting && <Spinner />}
            {initial ? "Save" : "Add and show PIN"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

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
  const [revealed, setRevealed] = useState<StaffCreated | null>(null)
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
            setRevealed(created)
          }
          setDialog({ open: false, editing: null })
          await refresh()
        }}
      />

      <PinReveal staff={revealed} onDone={() => setRevealed(null)} />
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
