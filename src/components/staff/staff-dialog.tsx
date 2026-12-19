"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { z } from "zod"

import { SelectField, Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { friendlyError } from "@/lib/api/errors"
import type { Staff } from "@/lib/api/types"
import { ROLE_LABELS, STAFF_ROLES, type StaffRole } from "@/lib/constants"

const staffSchema = z.object({
  fullName: z.string().trim().min(1, "Enter their name"),
  role: z.enum(STAFF_ROLES as [StaffRole, ...StaffRole[]], { message: "Choose a role" }),
})
export type StaffValues = z.infer<typeof staffSchema>

/** Add / edit a staff member. `roles` limits the choice — a manager can only add people below their rank. */
export function StaffDialog({
  open,
  initial,
  roles = STAFF_ROLES,
  onClose,
  onSubmit,
}: {
  open: boolean
  initial: Staff | null
  roles?: StaffRole[]
  onClose: () => void
  onSubmit: (values: StaffValues) => Promise<unknown>
}) {
  const roleOptions = roles.map((role) => ({ value: role, label: ROLE_LABELS[role] }))
  const [error, setError] = useState<string | null>(null)
  const form = useForm<StaffValues>({
    resolver: zodResolver(staffSchema),
    values: { fullName: initial?.fullName ?? "", role: initial?.role ?? (roles.includes("server") ? "server" : roles[0]) },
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
                <SelectField id="staff-role" value={field.value} onChange={field.onChange} options={roleOptions} />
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
