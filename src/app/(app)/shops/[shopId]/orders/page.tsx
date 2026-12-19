"use client"

import { useQuery } from "@tanstack/react-query"
import { useParams } from "next/navigation"

import { OrdersScreen } from "@/components/back-office/orders-screen"
import { OwnerShopApi } from "@/components/back-office/shop-api"
import { LoadingRows, PageHeader } from "@/components/common"
import { RevenueBars, Stat } from "@/components/dashboard/sales"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getShopDashboardSummary } from "@/lib/api/endpoints/back-office"
import { formatMoney } from "@/lib/format"
import { getShop } from "@/lib/api/endpoints/shops"
import { qk } from "@/lib/query-keys"

const DAYS = 14

function ShopSales({ shopId }: { shopId: string }) {
  const summary = useQuery({
    queryKey: ["shops", shopId, "dashboard", DAYS],
    queryFn: () => getShopDashboardSummary(shopId, DAYS),
  })
  if (summary.isPending) return <LoadingRows rows={2} />
  // The history below still works without it, so a failure here stays quiet.
  if (!summary.data) return null
  const { totals, series, topItems } = summary.data
  return (
    <section className="flex flex-col gap-4" aria-labelledby="shop-sales">
      <h2 id="shop-sales" className="text-lg font-semibold">
        Last {DAYS} days
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue" value={formatMoney(totals.revenue)} />
        <Stat label="Orders" value={String(totals.orderCount)} />
        <Stat label="Average order" value={formatMoney(totals.averageOrder)} />
        <Stat label="Net" value={formatMoney(totals.net)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Daily revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueBars series={series} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Best sellers</CardTitle>
          </CardHeader>
          <CardContent>
            {topItems.length === 0 ? (
              <p className="text-muted-foreground">Nothing sold yet.</p>
            ) : (
              <ol className="flex flex-col divide-y">
                {topItems.slice(0, 5).map((item, i) => (
                  <li key={item.name} className="flex min-h-11 items-center justify-between gap-3">
                    <span className="truncate">
                      <span className="text-muted-foreground tabular-nums">{i + 1}.</span> {item.name}
                    </span>
                    <span className="tabular-nums">{item.quantity}</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

export default function ShopOrdersPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  return (
    <>
      <PageHeader
        title="Orders"
        description={shop.data ? `What the till at ${shop.data.name} has taken, with receipts and refunds.` : undefined}
      />
      <ShopSales shopId={shopId} />
      <h2 className="text-lg font-semibold">Order history</h2>
      <OwnerShopApi shopId={shopId}>
        <OrdersScreen padded={false} />
      </OwnerShopApi>
    </>
  )
}
