"use client"

import { Suspense } from "react"

import { InventoryScreen } from "@/components/back-office/inventory-screen"
import { FullPageSpinner } from "@/components/common"
import { CounterPage } from "@/components/counter/counter-page"

export default function CounterStockPage() {
  return (
    <CounterPage title="Stock" needs="view_inventory">
      <Suspense fallback={<FullPageSpinner />}>
        <InventoryScreen />
      </Suspense>
    </CounterPage>
  )
}
