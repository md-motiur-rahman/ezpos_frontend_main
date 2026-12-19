"use client"

import { useQuery } from "@tanstack/react-query"
import { useParams } from "next/navigation"

import { RotaScreen } from "@/components/back-office/rota-screen"
import { OwnerShopApi } from "@/components/back-office/shop-api"
import { PageHeader } from "@/components/common"
import { getShop } from "@/lib/api/endpoints/shops"
import { qk } from "@/lib/query-keys"

export default function ShopRotaPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  return (
    <>
      <PageHeader
        title="Rota"
        description={shop.data ? `Who's working when at ${shop.data.name}, swap requests, and clock-ins.` : undefined}
      />
      <OwnerShopApi shopId={shopId}>
        <RotaScreen />
      </OwnerShopApi>
    </>
  )
}
