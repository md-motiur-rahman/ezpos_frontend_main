"use client"

import { MapPin, Plus } from "lucide-react"
import Link from "next/link"

import { EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/common"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { billingState, useCompany, useShops } from "@/hooks/use-company"

export default function ShopsPage() {
  const { data: company } = useCompany()
  const shops = useShops()
  const singleShopFull = company?.businessType === "single" && (shops.data?.length ?? 0) >= 1
  const { locked } = billingState(company)

  return (
    <>
      <PageHeader
        title="Shops"
        description="Every location in your business."
        actions={
          !singleShopFull && (
            <Button render={<Link href="/shops/new" />} nativeButton={false} disabled={locked}>
              <Plus /> Add shop
            </Button>
          )
        }
      />
      {singleShopFull && (
        <p className="text-sm text-muted-foreground">
          Your business is set up as a single shop. To add more,{" "}
          <Link href="/company" className="font-medium text-foreground underline underline-offset-4">
            switch to a chain
          </Link>
          .
        </p>
      )}

      {shops.isPending && <LoadingRows />}
      {shops.isError && <ErrorState error={shops.error} onRetry={() => shops.refetch()} />}
      {shops.data?.length === 0 && <EmptyState title="No shops yet" />}
      {shops.data && shops.data.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {shops.data.map((shop) => (
            <li key={shop.id}>
              <Card className="h-full">
                <CardHeader>
                  <CardTitle>
                    <Link href={`/shops/${shop.id}`} className="hover:underline">
                      {shop.name}
                    </Link>
                  </CardTitle>
                  <CardDescription className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    {[shop.addressLine1, shop.city, shop.postcode].filter(Boolean).join(", ")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">
                      {shop.vatRegistered ? `VAT ${shop.defaultVatRate ?? 0}%` : "Not VAT-registered"}
                    </Badge>
                    {shop.rotaEnabled && <Badge variant="outline">Rota</Badge>}
                    {shop.kdsEnabled && <Badge variant="outline">Kitchen screen</Badge>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" render={<Link href={`/shops/${shop.id}/staff`} />} nativeButton={false}>
                      Staff
                    </Button>
                    <Button variant="outline" render={<Link href={`/shops/${shop.id}/menu`} />} nativeButton={false}>
                      Shop menu
                    </Button>
                    <Button variant="ghost" render={<Link href={`/shops/${shop.id}`} />} nativeButton={false}>
                      Settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
