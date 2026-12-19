"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronRight, Plus } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { EmptyState, ErrorState, LoadingRows } from "@/components/common"
import { AllergenList, AllergenPicker } from "@/components/menu/allergen-picker"
import { CategoryIcon } from "@/components/menu/category-icon"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { type DraftLine, RecipeDraft, saveRecipeDraft } from "@/components/menu/recipe-editor"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { addRecipeIngredient, createItem, listCategories, listItems } from "@/lib/api/endpoints/menu"
import type { Allergen } from "@/lib/constants"
import { formatMoney } from "@/lib/format"
import { qk } from "@/lib/query-keys"

export function ItemsTab({ onGoToCategories }: { onGoToCategories: () => void }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const categories = useQuery({ queryKey: qk.categories, queryFn: listCategories })
  const items = useQuery({ queryKey: qk.items, queryFn: () => listItems() })
  const [adding, setAdding] = useState(false)
  const [allergens, setAllergens] = useState<Allergen[]>([])
  const [recipe, setRecipe] = useState<DraftLine[]>([])

  if (categories.isPending || items.isPending) return <LoadingRows rows={4} />
  if (categories.isError) return <ErrorState error={categories.error} onRetry={() => categories.refetch()} />
  if (items.isError) return <ErrorState error={items.error} onRetry={() => items.refetch()} />

  if (categories.data.length === 0) {
    return (
      <EmptyState
        title="Start with a category"
        description="Items live inside categories, like “Juices” or “Sandwiches”."
        action={<Button onClick={onGoToCategories}>Add a category</Button>}
      />
    )
  }

  const sortedCategories = [...categories.data].sort((a, b) => a.displayOrder - b.displayOrder)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setAllergens([])
            setAdding(true)
          }}
        >
          <Plus /> Add item
        </Button>
      </div>

      {items.data.length === 0 && <EmptyState title="No items yet" description="Add the first thing you sell." />}

      {sortedCategories.map((category) => {
        const inCategory = items.data
          .filter((i) => i.categoryId === category.id)
          .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
        if (inCategory.length === 0) return null
        return (
          <section key={category.id} className="flex flex-col gap-2" aria-labelledby={`cat-${category.id}`}>
            <h3 id={`cat-${category.id}`} className="flex items-center gap-3 font-semibold">
              <CategoryIcon name={category.name} className="size-9 text-base" />
              {category.name}
              {!category.isActive && <Badge variant="outline">Hidden</Badge>}
            </h3>
            <ul className="flex flex-col divide-y rounded-xl border">
              {inCategory.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/menu/items/${item.id}`}
                    className="flex min-h-14 items-center gap-3 p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center gap-2 font-medium">
                        {item.name}
                        {!item.isActive && <Badge variant="outline">Hidden</Badge>}
                      </span>
                      <AllergenList allergens={item.allergens} />
                    </div>
                    <span className="tabular-nums">{formatMoney(item.price)}</span>
                    <ChevronRight className="size-5 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <EntityDialog
        open={adding}
        title="Add an item"
        description="You can add sizes and extras on the next screen."
        submitLabel="Add item"
        fields={[
          { name: "name", label: "Name", kind: "text", required: true },
          {
            name: "categoryId",
            label: "Category",
            kind: "select",
            required: true,
            options: sortedCategories.map((c) => ({ value: c.id, label: c.name })),
          },
          { name: "price", label: "Price", kind: "money", required: true },
          { name: "description", label: "Description", kind: "textarea" },
        ]}
        initial={{ name: "", categoryId: sortedCategories[0]?.id ?? "", price: "", description: "" }}
        extra={
          <>
            <RecipeDraft value={recipe} onChange={setRecipe} />
            <AllergenPicker
              value={allergens}
              onChange={setAllergens}
              description="Allergens in the dish itself. Stock in its recipe adds its own automatically."
            />
          </>
        }
        onClose={() => {
          setAdding(false)
          setRecipe([])
        }}
        onSubmit={async (v) => {
          const item = await createItem({
            name: v.name.trim(),
            categoryId: v.categoryId,
            price: Number(v.price),
            description: v.description.trim() || undefined,
            allergens,
          })
          await saveRecipeDraft(recipe, (id, q) => addRecipeIngredient({ kind: "item", itemId: item.id }, id, q))
          await queryClient.invalidateQueries({ queryKey: ["menu"] })
          toast.success(`${item.name} added`)
          router.push(`/menu/items/${item.id}`)
        }}
      />
    </div>
  )
}
