"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { RotateCcw } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Switch } from "@/components/menu/switch"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  clearItemOverride,
  clearOptionOverride,
  clearVariantOverride,
  setItemOverride,
  setOptionOverride,
  setVariantOverride,
} from "@/lib/api/endpoints/shop-menu"
import { friendlyError } from "@/lib/api/errors"
import type { ResolvedMenuItem } from "@/lib/api/types"
import { formatDelta, formatMoney } from "@/lib/format"
import { qk } from "@/lib/query-keys"

type Target = "item" | "variant" | "option"

function PriceEditor({
  label,
  current,
  master,
  isDelta,
  onSave,
}: {
  label: string
  current: number
  master: number | null
  isDelta?: boolean
  onSave: (value: number) => void
}) {
  const [value, setValue] = useState(current.toFixed(2))
  const pattern = isDelta ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/
  const valid = pattern.test(value.trim()) && (isDelta || Number(value) > 0)
  const changed = Number(value) !== current
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">£</span>
        <Input
          aria-label={label}
          value={value}
          inputMode="decimal"
          onChange={(e) => setValue(e.target.value)}
          className="w-28 pl-7 text-right tabular-nums"
        />
      </span>
      <Button variant="outline" disabled={!valid || !changed} onClick={() => onSave(Number(value))}>
        Save
      </Button>
      {master !== null && master !== current && (
        <span className="text-sm text-muted-foreground">
          Master: {isDelta ? formatDelta(master) : formatMoney(master)}
        </span>
      )}
    </div>
  )
}

/** Change one master item's price/availability at this shop only. */
export function OverrideSheet({
  shopId,
  item,
  onClose,
}: {
  shopId: string
  item: ResolvedMenuItem | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.shopMenu(shopId) })

  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: () => {
      toast.success("Saved for this shop")
      refresh()
    },
    onError: (err) => toast.error(friendlyError(err)),
  })

  /**
   * The API can't remove just a price override (PATCH accepts only positive
   * prices) — DELETE clears price AND availability together. To go back to
   * the master price but stay switched off, clear, then switch off again.
   */
  function resetToMaster(target: Target, id: string, keepDisabled: boolean) {
    run.mutate(async () => {
      if (target === "item") {
        await clearItemOverride(shopId, id)
        if (keepDisabled) await setItemOverride(shopId, id, { isEnabled: false })
      } else if (target === "variant") {
        await clearVariantOverride(shopId, id)
        if (keepDisabled) await setVariantOverride(shopId, id, { isEnabled: false })
      } else {
        await clearOptionOverride(shopId, id)
        if (keepDisabled) await setOptionOverride(shopId, id, { isEnabled: false })
      }
    })
  }

  if (!item) return null
  const itemPriceDiffers = item.masterPrice !== null && item.price !== item.masterPrice

  return (
    <Sheet open={item !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{item.name}</SheetTitle>
          <SheetDescription>Changes here apply to this shop only. The master menu stays as it is.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-8">
          <section className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Available at this shop</span>
              <Switch
                checked={item.isEnabled}
                label={`${item.name} available`}
                disabled={run.isPending}
                onChange={(v) => run.mutate(() => setItemOverride(shopId, item.id, { isEnabled: v }))}
              />
            </div>
            {item.variants.length === 0 && (
              <>
                <span className="text-sm text-muted-foreground">Price at this shop</span>
                <PriceEditor
                  key={item.price}
                  label={`Price of ${item.name}`}
                  current={item.price}
                  master={item.masterPrice}
                  onSave={(v) => run.mutate(() => setItemOverride(shopId, item.id, { priceOverride: v }))}
                />
              </>
            )}
            {(itemPriceDiffers || !item.isEnabled) && (
              <Button variant="ghost" className="self-start" onClick={() => resetToMaster("item", item.id, false)}>
                <RotateCcw /> Reset to master
              </Button>
            )}
          </section>

          {item.variants.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="font-medium">Sizes</h3>
              {item.variants.map((v) => (
                <div key={v.id} className="flex flex-col gap-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium">
                      {v.name}
                      {!v.isEnabled && <Badge variant="outline">Off</Badge>}
                    </span>
                    <Switch
                      checked={v.isEnabled}
                      label={`${v.name} available`}
                      disabled={run.isPending}
                      onChange={(on) => run.mutate(() => setVariantOverride(shopId, v.id, { isEnabled: on }))}
                    />
                  </div>
                  <PriceEditor
                    key={v.price}
                    label={`Price of ${v.name}`}
                    current={v.price}
                    master={v.masterPrice}
                    onSave={(p) => run.mutate(() => setVariantOverride(shopId, v.id, { priceOverride: p }))}
                  />
                  {v.masterPrice !== null && v.price !== v.masterPrice && (
                    <Button variant="ghost" className="self-start" onClick={() => resetToMaster("variant", v.id, !v.isEnabled)}>
                      <RotateCcw /> Use master price
                    </Button>
                  )}
                </div>
              ))}
            </section>
          )}

          {item.modifierGroups.map((g) => (
            <section key={g.id} className="flex flex-col gap-3">
              <h3 className="font-medium">{g.name}</h3>
              {g.options.map((o) => (
                <div key={o.id} className="flex flex-col gap-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium">
                      {o.name}
                      {!o.isEnabled && <Badge variant="outline">Off</Badge>}
                    </span>
                    <Switch
                      checked={o.isEnabled}
                      label={`${o.name} available`}
                      disabled={run.isPending}
                      onChange={(on) => run.mutate(() => setOptionOverride(shopId, o.id, { isEnabled: on }))}
                    />
                  </div>
                  <PriceEditor
                    key={o.price}
                    label={`Price change for ${o.name}`}
                    current={o.price}
                    master={o.masterPriceDelta}
                    isDelta
                    onSave={(p) => run.mutate(() => setOptionOverride(shopId, o.id, { priceDeltaOverride: p }))}
                  />
                  {o.price !== o.masterPriceDelta && (
                    <Button variant="ghost" className="self-start" onClick={() => resetToMaster("option", o.id, !o.isEnabled)}>
                      <RotateCcw /> Use master price
                    </Button>
                  )}
                </div>
              ))}
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
