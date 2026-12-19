"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Link2Off, Pencil, Plus, Trash2 } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { ConfirmDialog, ErrorState, FullPageSpinner, PageHeader, SelectField } from "@/components/common"
import { AllergenList, AllergenPicker } from "@/components/menu/allergen-picker"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { selectionRule } from "@/components/menu/extras-tab"
import { RecipeEditor } from "@/components/menu/recipe-editor"
import { Switch } from "@/components/menu/switch"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  addRecipeIngredient,
  attachModifierGroup,
  createVariant,
  deleteItem,
  deleteVariant,
  detachModifierGroup,
  getItem,
  listCategories,
  listItemModifierGroups,
  listModifierGroups,
  listRecipe,
  listVariants,
  removeRecipeIngredient,
  updateItem,
  updateRecipeQuantity,
  updateVariant,
  type RecipeOwner,
} from "@/lib/api/endpoints/menu"
import { friendlyError } from "@/lib/api/errors"
import type { MenuVariant } from "@/lib/api/types"
import type { Allergen } from "@/lib/constants"
import { formatDelta, formatMoney } from "@/lib/format"
import { qk } from "@/lib/query-keys"

function recipeAdapter(owner: RecipeOwner, key: string) {
  return {
    key,
    list: () => listRecipe(owner),
    add: (id: string, q: number) => addRecipeIngredient(owner, id, q),
    update: (id: string, q: number) => updateRecipeQuantity(owner, id, q),
    remove: (id: string) => removeRecipeIngredient(owner, id),
  }
}

export default function ItemPage() {
  const { itemId } = useParams<{ itemId: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const item = useQuery({ queryKey: qk.item(itemId), queryFn: () => getItem(itemId) })
  const categories = useQuery({ queryKey: qk.categories, queryFn: listCategories })
  const variants = useQuery({ queryKey: qk.variants(itemId), queryFn: () => listVariants(itemId) })
  const attached = useQuery({ queryKey: qk.itemModifierGroups(itemId), queryFn: () => listItemModifierGroups(itemId) })
  const allGroups = useQuery({ queryKey: qk.modifierGroups, queryFn: listModifierGroups })

  const [editingDetails, setEditingDetails] = useState(false)
  const [allergens, setAllergens] = useState<Allergen[]>([])
  const [editingVariant, setEditingVariant] = useState<MenuVariant | "new" | null>(null)
  const [deletingVariant, setDeletingVariant] = useState<MenuVariant | null>(null)
  const [deletingItem, setDeletingItem] = useState(false)
  const [groupToAttach, setGroupToAttach] = useState("")

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["menu"] })
  const onError = (err: unknown) => toast.error(friendlyError(err))
  const toggleActive = useMutation({
    mutationFn: (isActive: boolean) => updateItem(itemId, { isActive }),
    onSuccess: refresh,
    onError,
  })
  const attach = useMutation({
    mutationFn: (groupId: string) => attachModifierGroup(itemId, groupId),
    onSuccess: () => {
      setGroupToAttach("")
      toast.success("Extras attached")
      refresh()
    },
    onError,
  })
  const detach = useMutation({
    mutationFn: (groupId: string) => detachModifierGroup(itemId, groupId),
    onSuccess: () => {
      toast.success("Extras removed from this item")
      refresh()
    },
    onError,
  })

  if (item.isPending) return <FullPageSpinner />
  if (item.isError) return <ErrorState error={item.error} onRetry={() => item.refetch()} />
  const it = item.data
  const categoryName = categories.data?.find((c) => c.id === it.categoryId)?.name
  const attachedIds = new Set(attached.data?.map((g) => g.id))
  const attachable = (allGroups.data ?? []).filter((g) => !attachedIds.has(g.id))
  const sortedVariants = [...(variants.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)

  return (
    <>
      <div>
        <Button variant="ghost" render={<Link href="/menu?tab=items" />} nativeButton={false}>
          <ArrowLeft /> Master menu
        </Button>
      </div>
      <PageHeader
        title={it.name}
        description={categoryName}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{it.isActive ? "On tills" : "Hidden"}</span>
            <Switch checked={it.isActive} onChange={(v) => toggleActive.mutate(v)} label="Show on tills" />
            <Button variant="outline" onClick={() => setDeletingItem(true)}>
              <Trash2 /> Delete
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle>Details</CardTitle>
            <CardDescription>{it.description || "No description"}</CardDescription>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setAllergens(it.allergens)
              setEditingDetails(true)
            }}
          >
            <Pencil /> Edit
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">Base price</span>
            <span className="text-xl font-semibold tabular-nums">{formatMoney(it.price)}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">Allergens on the dish</span>
            <AllergenList allergens={it.allergens} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle>Sizes</CardTitle>
            <CardDescription>A size&apos;s price replaces the base price — it isn&apos;t added to it.</CardDescription>
          </div>
          <Button variant="outline" onClick={() => setEditingVariant("new")}>
            <Plus /> Add size
          </Button>
        </CardHeader>
        <CardContent>
          {variants.isError && <ErrorState error={variants.error} onRetry={() => variants.refetch()} />}
          {sortedVariants.length === 0 ? (
            <p className="text-sm text-muted-foreground">One size only, at the base price.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {sortedVariants.map((v) => (
                <li key={v.id} className="flex items-center gap-2 p-3">
                  <span className="flex-1 font-medium">{v.name}</span>
                  <span className="tabular-nums">{formatMoney(v.price)}</span>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${v.name}`} onClick={() => setEditingVariant(v)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${v.name}`} onClick={() => setDeletingVariant(v)}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Extras</CardTitle>
          <CardDescription>Choices offered when this item is ordered. Prices are added on top.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {attached.isError && <ErrorState error={attached.error} onRetry={() => attached.refetch()} />}
          {attached.data?.length === 0 && <p className="text-sm text-muted-foreground">No extras attached.</p>}
          {attached.data && attached.data.length > 0 && (
            <ul className="flex flex-col divide-y rounded-lg border">
              {attached.data.map((g) => (
                <li key={g.id} className="flex items-start gap-2 p-3">
                  <div className="flex flex-1 flex-col gap-0.5">
                    <span className="font-medium">{g.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {selectionRule(g)} · {g.options.map((o) => `${o.name} (${formatDelta(o.price)})`).join(", ") || "no options"}
                    </span>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Remove ${g.name}`} onClick={() => detach.mutate(g.id)}>
                    <Link2Off />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {attachable.length > 0 ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="sm:flex-1">
                <SelectField
                  value={groupToAttach}
                  onChange={setGroupToAttach}
                  placeholder="Choose a group of extras…"
                  options={attachable.map((g) => ({ value: g.id, label: g.name }))}
                />
              </div>
              <Button variant="outline" disabled={!groupToAttach || attach.isPending} onClick={() => attach.mutate(groupToAttach)}>
                Attach
              </Button>
            </div>
          ) : (
            allGroups.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Create groups of extras in the{" "}
                <Link href="/menu?tab=extras" className="font-medium text-foreground underline underline-offset-4">
                  Extras tab
                </Link>
                .
              </p>
            )
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recipe</CardTitle>
          <CardDescription>
            What goes into one of these, for stock tracking. Sizes and extras add their own amounts on top.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h3 className="font-medium">Base recipe</h3>
            <RecipeEditor adapter={recipeAdapter({ kind: "item", itemId }, `item-${itemId}`)} emptyHint="No ingredients yet." />
          </div>
          {sortedVariants.map((v) => (
            <div key={v.id} className="flex flex-col gap-2">
              <h3 className="font-medium">Extra for {v.name}</h3>
              <RecipeEditor
                adapter={recipeAdapter({ kind: "variant", itemId, variantId: v.id }, `variant-${v.id}`)}
                emptyHint={`Nothing extra for ${v.name} — it uses the base recipe.`}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <EntityDialog
        open={editingDetails}
        title="Edit item"
        submitLabel="Save"
        fields={[
          { name: "name", label: "Name", kind: "text", required: true },
          {
            name: "categoryId",
            label: "Category",
            kind: "select",
            required: true,
            options: (categories.data ?? []).map((c) => ({ value: c.id, label: c.name })),
          },
          { name: "price", label: "Base price", kind: "money", required: true },
          { name: "description", label: "Description", kind: "textarea" },
        ]}
        initial={{ name: it.name, categoryId: it.categoryId, price: String(it.price), description: it.description ?? "" }}
        extra={<AllergenPicker value={allergens} onChange={setAllergens} />}
        onClose={() => setEditingDetails(false)}
        onSubmit={async (v) => {
          await updateItem(itemId, {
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
        open={editingVariant !== null}
        title={editingVariant === "new" ? "Add a size" : "Edit size"}
        submitLabel={editingVariant === "new" ? "Add size" : "Save"}
        fields={[
          { name: "name", label: "Name", kind: "text", required: true, description: "For example Regular or Large." },
          { name: "price", label: "Price for this size", kind: "money", required: true },
          { name: "displayOrder", label: "Position", kind: "int" },
        ]}
        initial={
          editingVariant && editingVariant !== "new"
            ? { name: editingVariant.name, price: String(editingVariant.price), displayOrder: String(editingVariant.displayOrder) }
            : { name: "", price: String(it.price), displayOrder: String(sortedVariants.length + 1) }
        }
        onClose={() => setEditingVariant(null)}
        onSubmit={async (v) => {
          const input = {
            name: v.name.trim(),
            price: Number(v.price),
            displayOrder: v.displayOrder ? Number(v.displayOrder) : undefined,
          }
          if (editingVariant === "new") await createVariant(itemId, input)
          else if (editingVariant) await updateVariant(itemId, editingVariant.id, input)
          toast.success(editingVariant === "new" ? "Size added" : "Size saved")
          refresh()
        }}
      />
      <ConfirmDialog
        open={deletingVariant !== null}
        onOpenChange={(o) => !o && setDeletingVariant(null)}
        title={`Delete the ${deletingVariant?.name} size?`}
        description="Past orders keep it; it just can't be ordered any more."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deletingVariant) return
          await deleteVariant(itemId, deletingVariant.id)
          toast.success("Size deleted")
          refresh()
        }}
      />
      <ConfirmDialog
        open={deletingItem}
        onOpenChange={setDeletingItem}
        title={`Delete ${it.name}?`}
        description="It disappears from every shop's menu. Past orders keep it. To take it off the tills for now, use the switch instead."
        confirmLabel="Delete item"
        destructive
        onConfirm={async () => {
          await deleteItem(itemId)
          await refresh()
          toast.success("Item deleted")
          router.replace("/menu?tab=items")
        }}
      />
    </>
  )
}
