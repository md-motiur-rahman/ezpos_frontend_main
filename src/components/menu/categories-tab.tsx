"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { CategoryIcon } from "@/components/menu/category-icon"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/menu/switch"
import { createCategory, deleteCategory, listCategories, listItems, updateCategory } from "@/lib/api/endpoints/menu"
import { friendlyError } from "@/lib/api/errors"
import type { MenuCategory } from "@/lib/api/types"
import { qk } from "@/lib/query-keys"

export function CategoriesTab() {
  const queryClient = useQueryClient()
  const categories = useQuery({ queryKey: qk.categories, queryFn: listCategories })
  const items = useQuery({ queryKey: qk.items, queryFn: () => listItems() })
  const [editing, setEditing] = useState<MenuCategory | "new" | null>(null)
  const [deleting, setDeleting] = useState<MenuCategory | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["menu"] })
  const toggle = useMutation({
    mutationFn: (c: MenuCategory) => updateCategory(c.id, { isActive: !c.isActive }),
    onSuccess: refresh,
    onError: (err) => toast.error(friendlyError(err)),
  })

  const countFor = (id: string) => items.data?.filter((i) => i.categoryId === id).length ?? 0
  const sorted = [...(categories.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add category
        </Button>
      </div>
      {categories.isPending && <LoadingRows />}
      {categories.isError && <ErrorState error={categories.error} onRetry={() => categories.refetch()} />}
      {categories.data?.length === 0 && (
        <EmptyState title="No categories yet" description="Categories are the tiles staff tap on the till, like “Juices” or “Sandwiches”." />
      )}
      {sorted.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
              <CategoryIcon name={c.name} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{c.name}</span>
                <span className="text-sm text-muted-foreground">
                  {countFor(c.id)} item{countFor(c.id) === 1 ? "" : "s"} · position {c.displayOrder}
                </span>
              </div>
              {!c.isActive && <Badge variant="outline">Hidden</Badge>}
              <Switch
                checked={c.isActive}
                onChange={() => toggle.mutate(c)}
                label={`Show ${c.name} on tills`}
              />
              <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <EntityDialog
        open={editing !== null}
        title={editing === "new" ? "Add a category" : "Edit category"}
        submitLabel={editing === "new" ? "Add category" : "Save"}
        fields={[
          { name: "name", label: "Name", kind: "text", required: true },
          { name: "displayOrder", label: "Position", kind: "int", description: "Lower numbers show first on the till." },
        ]}
        initial={
          editing && editing !== "new"
            ? { name: editing.name, displayOrder: String(editing.displayOrder) }
            : { name: "", displayOrder: String((categories.data?.length ?? 0) + 1) }
        }
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const input = { name: v.name.trim(), displayOrder: v.displayOrder ? Number(v.displayOrder) : undefined }
          if (editing === "new") await createCategory(input)
          else if (editing) await updateCategory(editing.id, input)
          toast.success(editing === "new" ? "Category added" : "Category saved")
          refresh()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="A category can only be deleted once it has no items. To keep it but take it off the tills, switch it off instead."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await deleteCategory(deleting.id)
          toast.success("Category deleted")
          refresh()
        }}
      />
    </div>
  )
}
