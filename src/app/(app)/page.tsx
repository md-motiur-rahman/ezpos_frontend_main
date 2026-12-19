"use client"

import { useQueries, useQuery } from "@tanstack/react-query"
import { AlertTriangle, ChefHat, Users } from "lucide-react"
import Link from "next/link"

import { useSession } from "@/components/auth/session-provider"
import { RevenueBars, Stat } from "@/components/dashboard/sales"
import { ErrorState, LoadingRows, PageHeader } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useCompany, useShops } from "@/hooks/use-company"
import { getInventoryOverview, listExpiredScans } from "@/lib/api/endpoints/back-office"
import { getDashboardSummary } from "@/lib/api/endpoints/company"
import { formatDate, formatMoney } from "@/lib/format"
import { qk } from "@/lib/query-keys"

const DAYS = 14

/** Low stock across every shop and out-of-date food per shop. Renders nothing when all is well. */
function Attention({ shops }: { shops: { id: string; name: string }[] }) {
  const low = useQuery({ queryKey: ["inventory-overview", true], queryFn: () => getInventoryOverview(true) })
  const expired = useQueries({
    queries: shops.map((shop) => ({
      queryKey: ["shops", shop.id, "safety", "expired"],
      queryFn: () => listExpiredScans(shop.id),
    })),
  })
  const lowCount = low.data?.length ?? 0
  const expiredByShop = shops
    .map((shop, i) => ({ shop, count: expired[i]?.data?.length ?? 0 }))
    .filter((e) => e.count > 0)
  if (lowCount === 0 && expiredByShop.length === 0) return null

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="size-5" /> Needs attention
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y">
          {lowCount > 0 && (
            <li className="flex min-h-11 items-center justify-between gap-3">
              <span>
                {lowCount} stock item{lowCount === 1 ? " is" : "s are"} running low
              </span>
              <Button render={<Link href="/stock" />} nativeButton={false} variant="outline" size="sm">
                View stock
              </Button>
            </li>
          )}
          {expiredByShop.map(({ shop, count }) => (
            <li key={shop.id} className="flex min-h-11 items-center justify-between gap-3">
              <span>
                {count} container{count === 1 ? "" : "s"} past {count === 1 ? "its" : "their"} date at {shop.name}
              </span>
              <Button render={<Link href={`/shops/${shop.id}/safety`} />} nativeButton={false} variant="outline" size="sm">
                Check
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export default function HomePage() {
  const { user } = useSession()
  const { data: company } = useCompany()
  const { data: shops } = useShops()
  const summary = useQuery({ queryKey: qk.dashboard(DAYS), queryFn: () => getDashboardSummary(DAYS) })
  const firstShopId = shops?.[0]?.id

  return (
    <>
      <PageHeader
        title={`Hello, ${user?.fullName.split(" ")[0] ?? "there"}`}
        description={company ? company.name : undefined}
      />

      {company?.subscriptionStatus === "trialing" && company.trialEndsAt && (
        <Card size="sm">
          <CardContent>
            Free trial — ends <span className="font-medium">{formatDate(company.trialEndsAt)}</span>.
          </CardContent>
        </Card>
      )}

      <Attention shops={shops ?? []} />

      <section className="flex flex-col gap-4" aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="text-lg font-semibold">
          Last {DAYS} days
        </h2>
        {summary.isPending && <LoadingRows rows={2} />}
        {summary.isError && <ErrorState error={summary.error} onRetry={() => summary.refetch()} />}
        {summary.data && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Revenue" value={formatMoney(summary.data.totals.revenue)} />
              <Stat label="Expenses" value={formatMoney(summary.data.totals.expense)} />
              <Stat label="Net" value={formatMoney(summary.data.totals.net)} />
              <Stat label="Orders" value={String(summary.data.totals.orderCount)} />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Daily revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <RevenueBars series={summary.data.series} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Revenue by shop</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col divide-y">
                    {summary.data.shopBreakdown.map((shop) => (
                      <li key={shop.shopId} className="flex min-h-11 items-center justify-between gap-3">
                        <Link href={`/shops/${shop.shopId}`} className="truncate font-medium hover:underline">
                          {shop.shopName}
                        </Link>
                        <span className="tabular-nums">{formatMoney(shop.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </section>

      {firstShopId && (
        <section className="grid gap-4 sm:grid-cols-2" aria-label="Next steps">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ChefHat className="size-5" /> Your menu
              </CardTitle>
              <CardDescription>Categories, items, sizes, extras and allergens, shared by every shop.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button render={<Link href="/menu" />} nativeButton={false} variant="outline">
                Open master menu
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="size-5" /> Your team
              </CardTitle>
              <CardDescription>Add staff and give them a PIN for the till.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button render={<Link href={`/shops/${firstShopId}/staff`} />} nativeButton={false} variant="outline">
                Manage staff
              </Button>
            </CardContent>
          </Card>
        </section>
      )}
    </>
  )
}
