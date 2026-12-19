"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ErrorState, LoadingRows, SelectField, Spinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { listIngredients } from "@/lib/api/endpoints/menu"
import { friendlyError } from "@/lib/api/errors"
import type { RecipeIngredient } from "@/lib/api/types"
import { qk } from "@/lib/query-keys"

export interface RecipeAdapter {
  key: string
  list: () => Promise<RecipeIngredient[]>
  add: (ingredientId: string, quantity: number) => Promise<unknown>
  update: (ingredientId: string, quantity: number) => Promise<unknown>
  remove: (ingredientId: string) => Promise<unknown>
}

function QuantityInput({ row, onSave }: { row: RecipeIngredient; onSave: (q: number) => void }) {
  const [value, setValue] = useState(String(row.quantity))
  const commit = () => {
    const n = Number(value)
    if (!Number.isFinite(n) || n <= 0) {
      setValue(String(row.quantity))
      toast.error("Quantity must be above 0")
      return
    }
    if (n !== row.quantity) onSave(n)
  }
  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label={`Quantity of ${row.name}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        inputMode="decimal"
        className="w-24 text-right tabular-nums"
      />
      <span className="w-10 text-sm text-muted-foreground">{row.unit}</span>
    </div>
  )
}

/**
 * Recipe quantities ADD UP across item + size + extras — the opposite of
 * pricing, where a size's price replaces the item's. A size's recipe lists
 * only what it adds on top of the base item.
 *
 * Recipes pick straight from stock: every stock item has a recipe ingredient
 * of the same name made by the API, measured in its smallest unit (g, ml,
 * pcs). A sale takes the amount off the selling shop's stock of that name.
 * `shopId` limits the choice to one shop's stock (shop-only items); the
 * shared menu offers stock held by any shop.
 */
export function RecipeEditor({
  adapter,
  emptyHint,
  shopId,
}: {
  adapter: RecipeAdapter
  emptyHint: string
  shopId?: string
}) {
  const queryClient = useQueryClient()
  const recipe = useQuery({ queryKey: qk.recipe(adapter.key), queryFn: adapter.list })
  const ingredients = useQuery({ queryKey: qk.ingredients, queryFn: listIngredients })
  const [addId, setAddId] = useState("")
  const [addQty, setAddQty] = useState("")

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.recipe(adapter.key) })
  const onError = (err: unknown) => toast.error(friendlyError(err))
  const add = useMutation({
    mutationFn: () => adapter.add(addId, Number(addQty)),
    onSuccess: () => {
      setAddId("")
      setAddQty("")
      invalidate()
    },
    onError,
  })
  const update = useMutation({
    mutationFn: ({ id, q }: { id: string; q: number }) => adapter.update(id, q),
    onSuccess: () => {
      toast.success("Quantity saved")
      invalidate()
    },
    onError,
  })
  const remove = useMutation({ mutationFn: adapter.remove, onSuccess: invalidate, onError })

  if (recipe.isPending) return <LoadingRows rows={2} />
  if (recipe.isError) return <ErrorState error={recipe.error} onRetry={() => recipe.refetch()} />

  const inStock = (id: string) => {
    const shops = ingredients.data?.find((i) => i.id === id)?.stockShopIds ?? []
    return shopId ? shops.includes(shopId) : shops.length > 0
  }
  const used = new Set(recipe.data.map((r) => r.id))
  const stock = (ingredients.data ?? []).filter((i) => inStock(i.id))
  const available = stock.filter((i) => !used.has(i.id))
  const qtyValid = Number(addQty) > 0
  const selectedUnit = ingredients.data?.find((i) => i.id === addId)?.unit

  return (
    <div className="flex flex-col gap-3">
      {recipe.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyHint}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {recipe.data.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <span className="flex flex-col">
                <span className="font-medium">{row.name}</span>
                {ingredients.data && !inStock(row.id) && (
                  <span className="text-sm text-destructive">
                    {shopId ? "Not in this shop's stock" : "Not in stock at any shop"} — sales won&apos;t deduct it
                  </span>
                )}
              </span>
              <div className="flex items-center gap-2">
                <QuantityInput row={row} onSave={(q) => update.mutate({ id: row.id, q })} />
                <Button variant="ghost" size="icon" aria-label={`Remove ${row.name}`} onClick={() => remove.mutate(row.id)}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {ingredients.data && stock.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Add stock items in {shopId ? "this shop's" : "a shop's"} Inventory first — recipes pick from stock.
        </p>
      ) : (
        available.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="sm:flex-1">
              <SelectField
                value={addId}
                onChange={setAddId}
                placeholder="Add from stock…"
                options={available.map((i) => ({ value: i.id, label: `${i.name} (${i.unit})` }))}
              />
            </div>
            <Input
              aria-label="Quantity"
              placeholder={selectedUnit ? `Qty (${selectedUnit})` : "Qty"}
              value={addQty}
              onChange={(e) => setAddQty(e.target.value)}
              inputMode="decimal"
              className="sm:w-32"
            />
            <Button variant="outline" disabled={!addId || !qtyValid || add.isPending} onClick={() => add.mutate()}>
              {add.isPending && <Spinner />}
              Add
            </Button>
          </div>
        )
      )}
    </div>
  )
}
