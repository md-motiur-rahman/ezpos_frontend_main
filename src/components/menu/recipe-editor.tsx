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
import type { Ingredient, RecipeIngredient } from "@/lib/api/types"
import { formatQuantity } from "@/lib/format"
import { qk } from "@/lib/query-keys"

/**
 * The stock a recipe can use: held by any shop for the shared menu, by
 * `shopId` for a shop-only item. Every stock item has a recipe ingredient of
 * the same name, made by the API.
 */
function useStock(shopId?: string) {
  const ingredients = useQuery({ queryKey: qk.ingredients, queryFn: listIngredients })
  const inStock = (id: string) => {
    const shops = ingredients.data?.find((i) => i.id === id)?.stockShopIds ?? []
    return shopId ? shops.includes(shopId) : shops.length > 0
  }
  const stock: Ingredient[] = (ingredients.data ?? []).filter((i) => inStock(i.id))
  return { ingredients, inStock, stock }
}

export interface DraftLine {
  ingredientId: string
  quantity: number
}

/**
 * The recipe picked while an item is being created, before it exists — so it
 * lives in the form's state and is saved by saveRecipeDraft once the item is.
 */
export function RecipeDraft({
  value,
  onChange,
  shopId,
}: {
  value: DraftLine[]
  onChange: (next: DraftLine[]) => void
  shopId?: string
}) {
  const { ingredients, stock } = useStock(shopId)
  const [addId, setAddId] = useState("")
  const [addQty, setAddQty] = useState("")
  const byId = new Map(stock.map((i) => [i.id, i]))
  const available = stock.filter((i) => !value.some((l) => l.ingredientId === i.id))
  const qtyValid = Number(addQty) > 0
  const selectedUnit = byId.get(addId)?.unit

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">Recipe</legend>
      <p className="text-sm text-muted-foreground">
        What one of these uses from stock. Each sale takes it off when the kitchen marks it ready.
      </p>
      {value.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border">
          {value.map((line) => {
            const item = byId.get(line.ingredientId)
            return (
              <li key={line.ingredientId} className="flex items-center justify-between gap-3 py-1 pr-1 pl-3">
                <span className="font-medium">{item?.name}</span>
                <span className="flex items-center gap-1">
                  <span className="tabular-nums">
                    {formatQuantity(line.quantity, item?.unit)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item?.name}`}
                    onClick={() => onChange(value.filter((l) => l.ingredientId !== line.ingredientId))}
                  >
                    <Trash2 />
                  </Button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {ingredients.isPending ? (
        <LoadingRows rows={1} />
      ) : stock.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No stock yet — add items in {shopId ? "this shop's" : "a shop's"} Inventory, or add the recipe later.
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
            <Button
              type="button"
              variant="outline"
              disabled={!addId || !qtyValid}
              onClick={() => {
                onChange([...value, { ingredientId: addId, quantity: Number(addQty) }])
                setAddId("")
                setAddQty("")
              }}
            >
              Add
            </Button>
          </div>
        )
      )}
    </fieldset>
  )
}

/**
 * Saves a drafted recipe onto the item just created. Never throws: the item
 * already exists, and failing the form would invite a second, duplicate
 * submit. Lines that didn't save are reported so they can be added on the
 * item's own screen.
 */
export async function saveRecipeDraft(
  lines: DraftLine[],
  add: (ingredientId: string, quantity: number) => Promise<unknown>
) {
  const results = await Promise.allSettled(lines.map((l) => add(l.ingredientId, l.quantity)))
  const failed = results.filter((r) => r.status === "rejected").length
  if (failed > 0) {
    toast.error(`${failed} recipe line${failed === 1 ? "" : "s"} didn't save — add ${failed === 1 ? "it" : "them"} on the item's screen.`)
  }
}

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
  const { ingredients, inStock, stock } = useStock(shopId)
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

  const used = new Set(recipe.data.map((r) => r.id))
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
