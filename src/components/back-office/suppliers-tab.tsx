"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { ConfirmDialog, EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { Button } from "@/components/ui/button"
import { createSupplier, deleteSupplier, listSuppliers, updateSupplier } from "@/lib/api/endpoints/back-office"
import type { Supplier } from "@/lib/api/types"

const FIELDS = [
  { name: "name", label: "Name", kind: "text" as const, required: true },
  { name: "contactName", label: "Contact person", kind: "text" as const },
  { name: "phone", label: "Phone", kind: "text" as const },
  { name: "email", label: "Email", kind: "text" as const },
  { name: "notes", label: "Notes", kind: "textarea" as const, description: "Delivery days, account number, cut-off times…" },
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function SuppliersTab() {
  const { shopId, call, can, key } = useShopApi()
  const queryClient = useQueryClient()
  const suppliers = useQuery({ queryKey: key("suppliers"), queryFn: () => call((t) => listSuppliers(shopId, t)) })
  const [editing, setEditing] = useState<Supplier | "new" | null>(null)
  const [deleting, setDeleting] = useState<Supplier | null>(null)
  const canManage = can("manage_inventory")
  const refresh = () => queryClient.invalidateQueries({ queryKey: key("suppliers") })
  const sorted = [...(suppliers.data ?? [])].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Who you buy from. Link them to stock items to know who to reorder from.</p>
        {canManage && (
          <Button onClick={() => setEditing("new")}>
            <Plus /> Add supplier
          </Button>
        )}
      </div>
      {suppliers.isPending && <LoadingRows />}
      {suppliers.isError && <ErrorState error={suppliers.error} onRetry={() => suppliers.refetch()} />}
      {suppliers.data?.length === 0 && <EmptyState title="No suppliers yet" />}
      {sorted.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((s) => (
            <li key={s.id} className="flex items-start gap-3 p-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-medium">
                  {s.name}
                  {s.contactName && <span className="font-normal text-muted-foreground"> · {s.contactName}</span>}
                </span>
                <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {s.phone && (
                    <a href={`tel:${s.phone}`} className="flex items-center gap-1 underline-offset-4 hover:underline">
                      <Phone className="size-3.5" /> {s.phone}
                    </a>
                  )}
                  {s.email && (
                    <a href={`mailto:${s.email}`} className="flex items-center gap-1 break-all underline-offset-4 hover:underline">
                      <Mail className="size-3.5" /> {s.email}
                    </a>
                  )}
                </span>
                {s.notes && <span className="text-sm text-muted-foreground">{s.notes}</span>}
              </div>
              {canManage && (
                <>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}>
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <EntityDialog
        open={editing !== null}
        title={editing === "new" ? "Add a supplier" : "Edit supplier"}
        submitLabel={editing === "new" ? "Add supplier" : "Save"}
        fields={FIELDS}
        initial={
          editing && editing !== "new"
            ? {
                name: editing.name,
                contactName: editing.contactName ?? "",
                phone: editing.phone ?? "",
                email: editing.email ?? "",
                notes: editing.notes ?? "",
              }
            : { name: "", contactName: "", phone: "", email: "", notes: "" }
        }
        crossCheck={(v): Record<string, string> =>
          v.email.trim() && !EMAIL.test(v.email.trim()) ? { email: "Enter a valid email address" } : {}
        }
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          // The API can't clear these text fields (no null), so only send what's filled in.
          const input = {
            name: v.name.trim(),
            ...(v.contactName.trim() ? { contactName: v.contactName.trim() } : {}),
            ...(v.phone.trim() ? { phone: v.phone.trim() } : {}),
            ...(v.email.trim() ? { email: v.email.trim() } : {}),
            ...(v.notes.trim() ? { notes: v.notes.trim() } : {}),
          }
          if (editing === "new") await call((t) => createSupplier(shopId, input, t))
          else if (editing) await call((t) => updateSupplier(shopId, editing.id, input, t))
          await refresh()
          toast.success(editing === "new" ? "Supplier added" : "Supplier saved")
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="It's removed from every stock item it supplies. Past purchase orders keep its name."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await call((t) => deleteSupplier(shopId, deleting.id, t))
          await refresh()
          toast.success("Supplier deleted")
        }}
      />
    </div>
  )
}
