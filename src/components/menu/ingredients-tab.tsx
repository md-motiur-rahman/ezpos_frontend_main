"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { AllergenList, AllergenPicker } from "@/components/menu/allergen-picker"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { Button } from "@/components/ui/button"
import { createIngredient, deleteIngredient, listIngredients, updateIngredient } from "@/lib/api/endpoints/menu"
import type { Ingredient } from "@/lib/api/types"
import type { Allergen } from "@/lib/constants"
import { qk } from "@/lib/query-keys"

export function IngredientsTab() {
  const queryClient = useQueryClient()
  const ingredients = useQuery({ queryKey: qk.ingredients, queryFn: listIngredients })
  const [editing, setEditing] = useState<Ingredient | "new" | null>(null)
  const [allergens, setAllergens] = useState<Allergen[]>([])
  const [deleting, setDeleting] = useState<Ingredient | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["menu"] })
  const open = (target: Ingredient | "new") => {
    setAllergens(target === "new" ? [] : target.allergens)
    setEditing(target)
  }
  const sorted = [...(ingredients.data ?? [])].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Ingredients go into recipes. Their allergens show on every dish that uses them.
        </p>
        <Button onClick={() => open("new")}>
          <Plus /> Add ingredient
        </Button>
      </div>
      {ingredients.isPending && <LoadingRows />}
      {ingredients.isError && <ErrorState error={ingredients.error} onRetry={() => ingredients.refetch()} />}
      {ingredients.data?.length === 0 && <EmptyState title="No ingredients yet" />}
      {sorted.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((ing) => (
            <li key={ing.id} className="flex items-center gap-3 p-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium">
                  {ing.name} <span className="font-normal text-muted-foreground">· measured in {ing.unit}</span>
                </span>
                <AllergenList allergens={ing.allergens} />
              </div>
              <Button variant="ghost" size="icon" aria-label={`Edit ${ing.name}`} onClick={() => open(ing)}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Delete ${ing.name}`} onClick={() => setDeleting(ing)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <EntityDialog
        open={editing !== null}
        title={editing === "new" ? "Add an ingredient" : "Edit ingredient"}
        submitLabel={editing === "new" ? "Add ingredient" : "Save"}
        fields={[
          { name: "name", label: "Name", kind: "text", required: true },
          { name: "unit", label: "Unit", kind: "text", required: true, description: "How recipes measure it, e.g. g, ml, slice." },
        ]}
        initial={editing && editing !== "new" ? { name: editing.name, unit: editing.unit } : { name: "", unit: "" }}
        extra={<AllergenPicker value={allergens} onChange={setAllergens} />}
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const input = { name: v.name.trim(), unit: v.unit.trim(), allergens }
          if (editing === "new") await createIngredient(input)
          else if (editing) await updateIngredient(editing.id, input)
          toast.success(editing === "new" ? "Ingredient added" : "Ingredient saved")
          refresh()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="It won't be available for recipes any more. Past records are kept."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await deleteIngredient(deleting.id)
          toast.success("Ingredient deleted")
          refresh()
        }}
      />
    </div>
  )
}
