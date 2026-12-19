"use client"

import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useState } from "react"

import { EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/common"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getInventoryOverview } from "@/lib/api/endpoints/back-office"
import type { InventoryOverviewItem } from "@/lib/api/types"
import { formatQuantity } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Owner only: every shop's stock on one page, low items first. */
export default function StockOverviewPage() {
  const [lowOnly, setLowOnly] = useState(false)
  const overview = useQuery({
    queryKey: ["inventory-overview", lowOnly],
    queryFn: () => getInventoryOverview(lowOnly),
  })

  const byShop = new Map<string, { name: string; items: InventoryOverviewItem[] }>()
  for (const item of overview.data ?? []) {
    const entry = byShop.get(item.shopId) ?? { name: item.shopName, items: [] }
    entry.items.push(item)
    byShop.set(item.shopId, entry)
  }
  const shops = [...byShop.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name))

  return (
    <>
      <PageHeader
        title="Stock overview"
        description="Every shop's stock in one place. Open a shop's inventory to change anything."
        actions={
          <Button variant={lowOnly ? "default" : "outline"} aria-pressed={lowOnly} onClick={() => setLowOnly((v) => !v)}>
            Low stock only
          </Button>
        }
      />
      {overview.isPending && <LoadingRows rows={4} />}
      {overview.isError && <ErrorState error={overview.error} onRetry={() => overview.refetch()} />}
      {overview.data?.length === 0 && (
        <EmptyState title={lowOnly ? "Nothing is low on stock" : "No stock items in any shop yet"} />
      )}
      {shops.map(([shopId, { name, items }]) => (
        <section key={shopId} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{name}</h2>
            <Button variant="ghost" size="sm" render={<Link href={`/shops/${shopId}/inventory`} />} nativeButton={false}>
              Open inventory
            </Button>
          </div>
          <ul className="flex flex-col divide-y rounded-xl border">
            {[...items]
              .sort((a, b) => Number(b.isLowStock) - Number(a.isLowStock) || a.name.localeCompare(b.name))
              .map((item) => (
                <li key={item.id} className="flex min-h-12 items-center gap-3 p-3">
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 font-medium">
                    {item.name}
                    {item.isLowStock && <Badge variant="destructive">Low</Badge>}
                  </span>
                  <span className={cn("tabular-nums", item.quantityOnHand < 0 && "text-destructive")}>
                    {formatQuantity(item.quantityOnHand, item.unit)}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}
