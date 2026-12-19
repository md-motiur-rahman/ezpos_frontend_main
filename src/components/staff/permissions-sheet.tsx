"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { ErrorState, LoadingRows } from "@/components/common"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { getEffectivePermissions, grantPermission, revokePermission } from "@/lib/api/endpoints/staff"
import { friendlyError } from "@/lib/api/errors"
import type { Staff } from "@/lib/api/types"
import { ALL_PERMISSIONS, PERMISSION_LABELS, ROLE_DEFAULT_PERMISSIONS, ROLE_LABELS, type Permission } from "@/lib/constants"
import { qk } from "@/lib/query-keys"

// Effective set = role defaults ∪ granted extras. Extras only ever ADD:
// a role's own defaults can't be taken away from one person.
export function PermissionsSheet({
  staff,
  shopId,
  onClose,
}: {
  staff: Staff | null
  shopId: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const effective = useQuery({
    queryKey: qk.permissions(staff?.id ?? ""),
    queryFn: () => getEffectivePermissions(staff!.id),
    enabled: staff !== null,
  })

  const toggle = useMutation({
    mutationFn: ({ permission, grant }: { permission: Permission; grant: boolean }) =>
      grant ? grantPermission(staff!.id, permission) : revokePermission(staff!.id, permission),
    onSuccess: (_, { grant, permission }) => {
      toast.success(`${PERMISSION_LABELS[permission].label} ${grant ? "granted" : "removed"}`)
      queryClient.invalidateQueries({ queryKey: qk.permissions(staff!.id) })
      queryClient.invalidateQueries({ queryKey: qk.auditLog(shopId) })
    },
    onError: (err) => toast.error(friendlyError(err)),
  })

  const defaults = staff ? ROLE_DEFAULT_PERMISSIONS[staff.role] : []

  return (
    <Sheet open={staff !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{staff?.fullName}&apos;s permissions</SheetTitle>
          <SheetDescription>
            {staff && `${ROLE_LABELS[staff.role]}s get the ticked ones by default. You can add extras for this person.`}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-2 px-4 pb-6">
          {effective.isPending && <LoadingRows rows={6} />}
          {effective.isError && <ErrorState error={effective.error} onRetry={() => effective.refetch()} />}
          {effective.data &&
            ALL_PERMISSIONS.map((permission) => {
              const fromRole = defaults.includes(permission)
              const has = effective.data.permissions.includes(permission)
              const id = `perm-${permission}`
              return (
                <label
                  key={permission}
                  htmlFor={id}
                  className="flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border p-3 has-disabled:cursor-default"
                >
                  <Checkbox
                    id={id}
                    checked={has}
                    disabled={fromRole || toggle.isPending}
                    onCheckedChange={(checked) => toggle.mutate({ permission, grant: checked === true })}
                    className="mt-0.5"
                  />
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {PERMISSION_LABELS[permission].label}
                      {fromRole && <Badge variant="secondary">Included with role</Badge>}
                      {!fromRole && has && <Badge variant="outline">Extra</Badge>}
                    </span>
                    <span className="text-sm text-muted-foreground">{PERMISSION_LABELS[permission].description}</span>
                  </span>
                </label>
              )
            })}
        </div>
      </SheetContent>
    </Sheet>
  )
}
