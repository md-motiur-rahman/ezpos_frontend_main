"use client"

import { OrdersScreen } from "@/components/back-office/orders-screen"
import { CounterShopApi } from "@/components/back-office/shop-api"

export default function CounterOrdersPage() {
  return (
    <CounterShopApi>
      <OrdersScreen openInTill />
    </CounterShopApi>
  )
}
