"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ChevronRight, Plus } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/common"
import { AllergenPicker } from "@/components/menu/allergen-picker"
import { CategoryIcon } from "@/components/menu/category-icon"
import { EntityDialog } from "@/components/menu/entity-dialog"
import { LocalItemSheet } from "@/components/menu/local-item-sheet"
import { type DraftLine, RecipeDraft, saveRecipeDraft } from "@/components/menu/recipe-editor"
import { OverrideSheet } from "@/components/menu/override-sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getShop } from "@/lib/api/endpoints/shops"
import {
  addLocalRecipeIngredient,
  createLocalItem,
  getResolvedMenu,
  listShopCategories,
} from "@/lib/api/endpoints/shop-menu"
import type { ResolvedMenuItem } from "@/lib/api/types"
import type { Allergen } from "@/lib/constants"
import { formatMoney } from "@/lib/format"
import { qk } from "@/lib/query-keys"

function priceLabel(item: ResolvedMenuItem) {
  const enabled = item.variants.filter((v) => v.isEnabled)
  if (enabled.length === 0) return formatMoney(item.price)
  const prices = enabled.map((v) => v.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  return min === max ? formatMoney(min) : `${formatMoney(min)} – ${formatMoney(max)}`
}

function hasShopChanges(item: ResolvedMenuItem) {
  if (item.source === "local") return false
  return (
    !item.isEnabled ||
    item.price !== item.masterPrice ||
    item.variants.some((v) => !v.isEnabled || v.price !== v.masterPrice) ||
    item.modifierGroups.some((g) => g.options.some((o) => !o.isEnabled || o.price !== o.masterPriceDelta))
  )
}

export default function ShopMenuPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const queryClient = useQueryClient()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  const menu = useQuery({ queryKey: qk.shopMenu(shopId), queryFn: () => getResolvedMenu(shopId) })
  const categories = useQuery({ queryKey: qk.shopCategories(shopId), queryFn: () => listShopCategories(shopId) })
  // Keep only the id so the open sheet always shows the freshest menu data.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [allergens, setAllergens] = useState<Allergen[]>([])
  const [recipe, setRecipe] = useState<DraftLine[]>([])

  const selected = menu.data?.find((i) => i.id === selectedId) ?? null
  const sortedCategories = [...(categories.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)

  return (
    <>
      <PageHeader
        title="Shop menu"
        description={
          shop.data ? `What ${shop.data.name}'s till shows. Change prices or switch items off here — for this shop only.` : undefined
        }
        actions={
          <Button
            onClick={() => {
              setAllergens([])
              setAdding(true)
            }}
            disabled={sortedCategories.length === 0}
          >
            <Plus /> Shop-only item
          </Button>
        }
      />

      {(menu.isPending || categories.isPending) && <LoadingRows rows={4} />}
      {menu.isError && <ErrorState error={menu.error} onRetry={() => menu.refetch()} />}
      {menu.data && menu.data.length === 0 && (
        <EmptyState
          title="The menu is empty"
          description="Build the menu once in the master menu — every shop gets it."
          action={
            <Button render={<Link href="/menu" />} nativeButton={false}>
              Open master menu
            </Button>
          }
        />
      )}

      {menu.data &&
        menu.data.length > 0 &&
        sortedCategories.map((category) => {
          const inCategory = menu.data
            .filter((i) => i.categoryId === category.id)
            .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
          if (inCategory.length === 0) return null
          return (
            <section key={category.id} className="flex flex-col gap-2" aria-labelledby={`shopcat-${category.id}`}>
              <h2 id={`shopcat-${category.id}`} className="flex items-center gap-3 font-semibold">
                <CategoryIcon name={category.name} className="size-9 text-base" />
                {category.name}
              </h2>
              <ul className="flex flex-col divide-y rounded-xl border">
                {inCategory.map((item) => (
                  <li key={`${item.source}-${item.id}`}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="flex min-h-14 w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/50"
                    >
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <span className={item.isEnabled ? "font-medium" : "font-medium text-muted-foreground line-through"}>
                          {item.name}
                        </span>
                        {item.source === "local" && <Badge variant="secondary">Shop-only</Badge>}
                        {!item.isEnabled && <Badge variant="outline">Off at this shop</Badge>}
                        {item.isEnabled && hasShopChanges(item) && <Badge variant="outline">Shop price</Badge>}
                      </span>
                      <span className="tabular-nums">{priceLabel(item)}</span>
                      <ChevronRight className="size-5 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

      {selected?.source === "master" && <OverrideSheet shopId={shopId} item={selected} onClose={() => setSelectedId(null)} />}
      {selected?.source === "local" && (
        <LocalItemSheet shopId={shopId} item={selected} categories={sortedCategories} onClose={() => setSelectedId(null)} />
      )}

      <EntityDialog
        open={adding}
        title="Add a shop-only item"
        description="Sold at this shop only — it won't appear in your other shops."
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
            <RecipeDraft shopId={shopId} value={recipe} onChange={setRecipe} />
            <AllergenPicker value={allergens} onChange={setAllergens} />
          </>
        }
        onClose={() => {
          setAdding(false)
          setRecipe([])
        }}
        onSubmit={async (v) => {
          const item = await createLocalItem(shopId, {
            name: v.name.trim(),
            categoryId: v.categoryId,
            price: Number(v.price),
            description: v.description.trim() || undefined,
            allergens,
          })
          await saveRecipeDraft(recipe, (id, q) => addLocalRecipeIngredient(shopId, item.id, id, q))
          await queryClient.invalidateQueries({ queryKey: ["shops", shopId, "menu"] })
          toast.success(`${item.name} added to this shop`)
        }}
      />
    </>
  )
}
