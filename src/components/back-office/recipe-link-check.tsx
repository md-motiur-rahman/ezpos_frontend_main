"use client"

import { useQueryClient } from "@tanstack/react-query"
import { Link2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  createInventoryItem,
  linkIngredient,
  listIngredientLinks,
  listInventoryItems,
} from "@/lib/api/endpoints/back-office"
import { listIngredients } from "@/lib/api/endpoints/menu"
import { friendlyError } from "@/lib/api/errors"
import type { Ingredient } from "@/lib/api/types"

/**
 * Owner only. When a dish is marked ready, each recipe ingredient comes out of
 * the stock item it's linked to — and an unlinked ingredient is silently
 * skipped. This finds those gaps (one request per stock item, so it runs on
 * demand, not on every page load) and can fill them in one go.
 */
export function RecipeLinkCheck() {
  const { shopId, call, key, actor } = useShopApi()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [creating, setCreating] = useState(false)
  const [unlinked, setUnlinked] = useState<Ingredient[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)

  if (actor !== "owner") return null

  async function check() {
    setOpen(true)
    setChecking(true)
    setError(null)
    setUnlinked(null)
    try {
      const [ingredients, items] = await Promise.all([listIngredients(), call((t) => listInventoryItems(shopId, t))])
      const linked = new Set<string>()
      for (const item of items) {
        for (const link of await call((t) => listIngredientLinks(shopId, item.id, t))) linked.add(link.ingredientId)
      }
      setTotal(ingredients.length)
      setUnlinked(ingredients.filter((i) => !linked.has(i.id)).sort((a, b) => a.name.localeCompare(b.name)))
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setChecking(false)
    }
  }

  async function createAll() {
    if (!unlinked) return
    setCreating(true)
    setError(null)
    let done = 0
    try {
      for (const ing of unlinked) {
        const item = await call((t) => createInventoryItem(shopId, { name: ing.name, unit: ing.unit, quantityOnHand: 0 }, t))
        await call((t) => linkIngredient(shopId, item.id, ing.id, 1, t))
        done++
      }
      toast.success(`${done} stock item${done === 1 ? "" : "s"} created and linked — enter what you have with a stock count`)
      setUnlinked([])
    } catch (err) {
      setError(`${done} done, then: ${friendlyError(err)}`)
      setUnlinked((u) => (u ? u.slice(done) : u))
    } finally {
      await queryClient.invalidateQueries({ queryKey: key("inventory") })
      setCreating(false)
    }
  }

  return (
    <>
      <Button variant="outline" onClick={check}>
        <Link2 /> Check recipe links
      </Button>
      <Dialog open={open} onOpenChange={(o) => !o && !creating && setOpen(false)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recipe ingredients without stock</DialogTitle>
            <DialogDescription>
              Sales can only take an ingredient out of stock if it&apos;s linked to a stock item at this shop.
            </DialogDescription>
          </DialogHeader>
          {checking && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Spinner /> Checking every stock item…
            </p>
          )}
          {unlinked?.length === 0 &&
            (total === 0 ? (
              <p>No recipe ingredients yet. Add them in the master menu&apos;s Ingredients tab, then come back.</p>
            ) : (
              <p className="font-medium">Every ingredient is linked. Sales will reduce stock.</p>
            ))}
          {unlinked && unlinked.length > 0 && (
            <div className="flex flex-col gap-3">
              <p>
                {unlinked.length} ingredient{unlinked.length === 1 ? " isn't" : "s aren't"} linked, so selling dishes that
                use {unlinked.length === 1 ? "it" : "them"} won&apos;t change stock:
              </p>
              <ul className="flex flex-col divide-y rounded-xl border">
                {unlinked.map((i) => (
                  <li key={i.id} className="flex min-h-11 items-center justify-between gap-3 px-3">
                    <span className="font-medium">{i.name}</span>
                    <span className="text-sm text-muted-foreground">{i.unit}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                Already have a stock item for one? Link it from that item instead. Otherwise create them all here — each
                starts at 0, counted in the recipe&apos;s unit.
              </p>
              <Button size="lg" disabled={creating} onClick={createAll}>
                {creating && <Spinner />}
                Create and link {unlinked.length} stock item{unlinked.length === 1 ? "" : "s"}
              </Button>
            </div>
          )}
          <FormError message={error} />
        </DialogContent>
      </Dialog>
    </>
  )
}
