"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link2Off, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, SelectField } from "@/components/common"
import { AllergenList, AllergenPicker } from "@/components/menu/allergen-picker"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { selectionRule } from "@/components/menu/extras-tab"
import { RecipeEditor } from "@/components/menu/recipe-editor"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { listModifierGroups } from "@/lib/api/endpoints/menu"
import {
  addLocalRecipeIngredient,
  attachLocalModifierGroup,
  createLocalVariant,
  deleteLocalItem,
  deleteLocalVariant,
  detachLocalModifierGroup,
  listLocalRecipe,
  removeLocalRecipeIngredient,
  updateLocalItem,
  updateLocalRecipeQuantity,
} from "@/lib/api/endpoints/shop-menu"
import { friendlyError } from "@/lib/api/errors"
import type { ResolvedMenuItem, ShopMenuCategory } from "@/lib/api/types"
import type { Allergen } from "@/lib/constants"
import { formatDelta, formatMoney } from "@/lib/format"
import { qk } from "@/lib/query-keys"

/** A shop-only item: exists in this shop alone, edited directly (no overrides). */
export function LocalItemSheet({
  shopId,
  item,
  categories,
  onClose,
}: {
  shopId: string
  item: ResolvedMenuItem | null
  categories: ShopMenuCategory[]
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const groups = useQuery({ queryKey: qk.modifierGroups, queryFn: listModifierGroups })
  const [editing, setEditing] = useState(false)
  const [allergens, setAllergens] = useState<Allergen[]>([])
  const [addingSize, setAddingSize] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [groupToAttach, setGroupToAttach] = useState("")

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["shops", shopId, "menu"] })
  const onError = (err: unknown) => toast.error(friendlyError(err))
  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: refresh,
    onError,
  })

  if (!item) return null
  const attachedIds = new Set(item.modifierGroups.map((g) => g.id))
  const attachable = (groups.data ?? []).filter((g) => !attachedIds.has(g.id))
  const categoryName = categories.find((c) => c.id === item.categoryId)?.name

  return (
    <Sheet open={item !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{item.name}</SheetTitle>
          <SheetDescription>Shop-only item{categoryName ? ` · ${categoryName}` : ""}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-8">
          <section className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xl font-semibold tabular-nums">{formatMoney(item.price)}</span>
              <Button
                variant="outline"
                onClick={() => {
                  setAllergens(item.allergens)
                  setEditing(true)
                }}
              >
                <Pencil /> Edit
              </Button>
            </div>
            <AllergenList allergens={item.allergens} />
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Sizes</h3>
              <Button variant="outline" size="sm" onClick={() => setAddingSize(true)}>
                <Plus /> Add size
              </Button>
            </div>
            {item.variants.length === 0 ? (
              <p className="text-sm text-muted-foreground">One size only.</p>
            ) : (
              <ul className="flex flex-col divide-y rounded-lg border">
                {item.variants.map((v) => (
                  <li key={v.id} className="flex items-center gap-2 p-3">
                    <span className="flex-1 font-medium">{v.name}</span>
                    <span className="tabular-nums">{formatMoney(v.price)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${v.name}`}
                      onClick={() => run.mutate(() => deleteLocalVariant(shopId, item.id, v.id))}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="font-medium">Extras</h3>
            {item.modifierGroups.length === 0 && <p className="text-sm text-muted-foreground">No extras attached.</p>}
            {item.modifierGroups.length > 0 && (
              <ul className="flex flex-col divide-y rounded-lg border">
                {item.modifierGroups.map((g) => (
                  <li key={g.id} className="flex items-start gap-2 p-3">
                    <div className="flex flex-1 flex-col gap-0.5">
                      <span className="font-medium">{g.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {selectionRule(g)} · {g.options.map((o) => `${o.name} (${formatDelta(o.price)})`).join(", ")}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${g.name}`}
                      onClick={() => run.mutate(() => detachLocalModifierGroup(shopId, item.id, g.id))}
                    >
                      <Link2Off />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {attachable.length > 0 && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="sm:flex-1">
                  <SelectField
                    value={groupToAttach}
                    onChange={setGroupToAttach}
                    placeholder="Choose a group of extras…"
                    options={attachable.map((g) => ({ value: g.id, label: g.name }))}
                  />
                </div>
                <Button
                  variant="outline"
                  disabled={!groupToAttach}
                  onClick={() =>
                    run.mutate(async () => {
                      await attachLocalModifierGroup(shopId, item.id, groupToAttach)
                      setGroupToAttach("")
                    })
                  }
                >
                  Attach
                </Button>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="font-medium">Recipe</h3>
            <RecipeEditor
              shopId={shopId}
              emptyHint="No ingredients yet."
              adapter={{
                key: `local-${item.id}`,
                list: () => listLocalRecipe(shopId, item.id),
                add: (id, q) => addLocalRecipeIngredient(shopId, item.id, id, q),
                update: (id, q) => updateLocalRecipeQuantity(shopId, item.id, id, q),
                remove: (id) => removeLocalRecipeIngredient(shopId, item.id, id),
              }}
            />
          </section>

          <Button variant="outline" className="self-start" onClick={() => setDeleting(true)}>
            <Trash2 /> Delete this item
          </Button>
        </div>

        <EntityDialog
          open={editing}
          title={`Edit ${item.name}`}
          submitLabel="Save"
          fields={[
            { name: "name", label: "Name", kind: "text", required: true },
            {
              name: "categoryId",
              label: "Category",
              kind: "select",
              required: true,
              options: categories.map((c) => ({ value: c.id, label: c.name })),
            },
            { name: "price", label: "Price", kind: "money", required: true },
            { name: "description", label: "Description", kind: "textarea" },
          ]}
          initial={{ name: item.name, categoryId: item.categoryId, price: String(item.price), description: item.description ?? "" }}
          extra={<AllergenPicker value={allergens} onChange={setAllergens} />}
          onClose={() => setEditing(false)}
          onSubmit={async (v) => {
            await updateLocalItem(shopId, item.id, {
              name: v.name.trim(),
              categoryId: v.categoryId,
              price: Number(v.price),
              description: v.description.trim(),
              allergens,
            })
            toast.success("Item saved")
            refresh()
          }}
        />
        <EntityDialog
          open={addingSize}
          title="Add a size"
          submitLabel="Add size"
          fields={[
            { name: "name", label: "Name", kind: "text", required: true },
            { name: "price", label: "Price for this size", kind: "money", required: true },
          ]}
          initial={{ name: "", price: String(item.price) }}
          onClose={() => setAddingSize(false)}
          onSubmit={async (v) => {
            await createLocalVariant(shopId, item.id, { name: v.name.trim(), price: Number(v.price) })
            toast.success("Size added")
            refresh()
          }}
        />
        <ConfirmDialog
          open={deleting}
          onOpenChange={setDeleting}
          title={`Delete ${item.name}?`}
          description="It's removed from this shop's menu. Past orders keep it."
          confirmLabel="Delete"
          destructive
          onConfirm={async () => {
            await deleteLocalItem(shopId, item.id)
            toast.success("Item deleted")
            await refresh()
            onClose()
          }}
        />
      </SheetContent>
    </Sheet>
  )
}
