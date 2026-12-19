"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { RecipeEditor } from "@/components/menu/recipe-editor"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  addRecipeIngredient,
  createModifierGroup,
  createModifierOption,
  deleteModifierGroup,
  deleteModifierOption,
  listModifierGroups,
  listModifierOptions,
  listRecipe,
  removeRecipeIngredient,
  updateModifierGroup,
  updateModifierOption,
  updateRecipeQuantity,
  type RecipeOwner,
} from "@/lib/api/endpoints/menu"
import type { ModifierGroup, ModifierOption } from "@/lib/api/types"
import { formatDelta } from "@/lib/format"
import { qk } from "@/lib/query-keys"

export function selectionRule(g: { minSelections: number; maxSelections: number }) {
  if (g.minSelections === 0) return `Optional · up to ${g.maxSelections}`
  if (g.minSelections === g.maxSelections) return `Required · choose ${g.minSelections}`
  return `Required · choose ${g.minSelections}–${g.maxSelections}`
}

function GroupCard({
  group,
  onEdit,
  onDelete,
}: {
  group: ModifierGroup
  onEdit: () => void
  onDelete: () => void
}) {
  const queryClient = useQueryClient()
  const options = useQuery({ queryKey: qk.modifierOptions(group.id), queryFn: () => listModifierOptions(group.id) })
  const [editing, setEditing] = useState<ModifierOption | "new" | null>(null)
  const [deleting, setDeleting] = useState<ModifierOption | null>(null)
  const [recipeFor, setRecipeFor] = useState<ModifierOption | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["menu"] })
  const sorted = [...(options.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)

  const owner: RecipeOwner | null = recipeFor ? { kind: "option", groupId: group.id, optionId: recipeFor.id } : null

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle>{group.name}</CardTitle>
          <CardDescription>{selectionRule(group)}</CardDescription>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label={`Edit ${group.name}`} onClick={onEdit}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${group.name}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {options.isPending && <LoadingRows rows={2} />}
        {options.isError && <ErrorState error={options.error} onRetry={() => options.refetch()} />}
        {sorted.length === 0 && options.isSuccess && (
          <p className="text-sm text-muted-foreground">No options yet — add the choices customers pick from.</p>
        )}
        {sorted.length > 0 && (
          <ul className="flex flex-col divide-y rounded-lg border">
            {sorted.map((o) => (
              <li key={o.id} className="flex items-center gap-2 p-3">
                <span className="flex-1 font-medium">{o.name}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{formatDelta(o.priceDelta)}</span>
                <Button variant="ghost" size="icon" aria-label={`Recipe for ${o.name}`} onClick={() => setRecipeFor(o)}>
                  <BookOpen />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Edit ${o.name}`} onClick={() => setEditing(o)}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Delete ${o.name}`} onClick={() => setDeleting(o)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div>
          <Button variant="outline" onClick={() => setEditing("new")}>
            <Plus /> Add option
          </Button>
        </div>
      </CardContent>

      <EntityDialog
        open={editing !== null}
        title={editing === "new" ? `Add an option to ${group.name}` : "Edit option"}
        submitLabel={editing === "new" ? "Add option" : "Save"}
        fields={[
          { name: "name", label: "Name", kind: "text", required: true },
          {
            name: "priceDelta",
            label: "Price change",
            kind: "delta",
            description: "Added to the item's price. 0 for no charge; negative to take money off.",
          },
          { name: "displayOrder", label: "Position", kind: "int" },
        ]}
        initial={
          editing && editing !== "new"
            ? { name: editing.name, priceDelta: String(editing.priceDelta), displayOrder: String(editing.displayOrder) }
            : { name: "", priceDelta: "0", displayOrder: String(sorted.length + 1) }
        }
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const input = {
            name: v.name.trim(),
            priceDelta: v.priceDelta ? Number(v.priceDelta) : 0,
            displayOrder: v.displayOrder ? Number(v.displayOrder) : undefined,
          }
          if (editing === "new") await createModifierOption(group.id, input)
          else if (editing) await updateModifierOption(group.id, editing.id, input)
          toast.success(editing === "new" ? "Option added" : "Option saved")
          refresh()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="Customers won't be able to choose it any more. Past orders keep it."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await deleteModifierOption(group.id, deleting.id)
          toast.success("Option deleted")
          refresh()
        }}
      />
      <Sheet open={recipeFor !== null} onOpenChange={(o) => !o && setRecipeFor(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{recipeFor?.name}: recipe</SheetTitle>
            <SheetDescription>What choosing this option adds to the item&apos;s recipe.</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {owner && (
              <RecipeEditor
                emptyHint="Nothing extra is used when this option is chosen."
                adapter={{
                  key: `option-${recipeFor!.id}`,
                  list: () => listRecipe(owner),
                  add: (id, q) => addRecipeIngredient(owner, id, q),
                  update: (id, q) => updateRecipeQuantity(owner, id, q),
                  remove: (id) => removeRecipeIngredient(owner, id),
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </Card>
  )
}

export function ExtrasTab() {
  const queryClient = useQueryClient()
  const groups = useQuery({ queryKey: qk.modifierGroups, queryFn: listModifierGroups })
  const [editing, setEditing] = useState<ModifierGroup | "new" | null>(null)
  const [deleting, setDeleting] = useState<ModifierGroup | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["menu"] })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Groups of choices like “Choose your milk” or “Extras”. Attach them to items on the item&apos;s page.
        </p>
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add group
        </Button>
      </div>
      {groups.isPending && <LoadingRows />}
      {groups.isError && <ErrorState error={groups.error} onRetry={() => groups.refetch()} />}
      {groups.data?.length === 0 && <EmptyState title="No extras yet" />}
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.data?.map((g) => (
          <GroupCard key={g.id} group={g} onEdit={() => setEditing(g)} onDelete={() => setDeleting(g)} />
        ))}
      </div>

      <EntityDialog
        open={editing !== null}
        title={editing === "new" ? "Add a group of extras" : "Edit group"}
        submitLabel={editing === "new" ? "Add group" : "Save"}
        fields={[
          { name: "name", label: "Name", kind: "text", required: true },
          {
            name: "minSelections",
            label: "Minimum choices",
            kind: "int",
            min: 0,
            required: true,
            description: "0 makes it optional. 1 or more means staff must choose before adding the item.",
          },
          { name: "maxSelections", label: "Maximum choices", kind: "int", min: 1, required: true },
        ]}
        crossCheck={(v): Record<string, string> =>
          Number(v.minSelections) > Number(v.maxSelections)
            ? { minSelections: "Can't be more than the maximum" }
            : {}
        }
        initial={
          editing && editing !== "new"
            ? { name: editing.name, minSelections: String(editing.minSelections), maxSelections: String(editing.maxSelections) }
            : { name: "", minSelections: "0", maxSelections: "1" }
        }
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const input = {
            name: v.name.trim(),
            minSelections: Number(v.minSelections),
            maxSelections: Number(v.maxSelections),
          }
          if (editing === "new") await createModifierGroup(input)
          else if (editing) await updateModifierGroup(editing.id, input)
          toast.success(editing === "new" ? "Group added" : "Group saved")
          refresh()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="A group can only be deleted once all its options are removed."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await deleteModifierGroup(deleting.id)
          toast.success("Group deleted")
          refresh()
        }}
      />
    </div>
  )
}
