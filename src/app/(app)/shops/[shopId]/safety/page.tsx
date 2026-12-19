"use client"

import { useQuery } from "@tanstack/react-query"
import { useParams } from "next/navigation"

import { SafetyScreen } from "@/components/back-office/safety-screen"
import { OwnerShopApi } from "@/components/back-office/shop-api"
import { PageHeader } from "@/components/common"
import { getShop } from "@/lib/api/endpoints/shops"
import { qk } from "@/lib/query-keys"

export default function ShopSafetyPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  return (
    <>
      <PageHeader
        title="Food safety"
        description={
          shop.data
            ? `Use-by labels and out-of-date checks at ${shop.data.name}. Shelf lives and barcodes are set on each stock item.`
            : undefined
        }
      />
      <OwnerShopApi shopId={shopId}>
        <SafetyScreen />
      </OwnerShopApi>
    </>
  )
}
