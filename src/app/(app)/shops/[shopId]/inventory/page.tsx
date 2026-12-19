"use client"

import { useQuery } from "@tanstack/react-query"
import { useParams } from "next/navigation"
import { Suspense } from "react"

import { InventoryScreen } from "@/components/back-office/inventory-screen"
import { OwnerShopApi } from "@/components/back-office/shop-api"
import { FullPageSpinner, PageHeader } from "@/components/common"
import { getShop } from "@/lib/api/endpoints/shops"
import { qk } from "@/lib/query-keys"

export default function ShopInventoryPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  return (
    <>
      <PageHeader
        title="Inventory"
        description={shop.data ? `Stock, deliveries and wastage at ${shop.data.name}.` : undefined}
      />
      <OwnerShopApi shopId={shopId}>
        <Suspense fallback={<FullPageSpinner />}>
          <InventoryScreen />
        </Suspense>
      </OwnerShopApi>
    </>
  )
}
