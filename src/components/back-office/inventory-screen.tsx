"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { PurchasesTab } from "@/components/back-office/purchases-tab"
import { StockTab } from "@/components/back-office/stock-tab"
import { SuppliersTab } from "@/components/back-office/suppliers-tab"
import { WastageTab } from "@/components/back-office/wastage-tab"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const TABS = ["stock", "purchases", "wastage", "suppliers"] as const
type Tab = (typeof TABS)[number]

/** Stock, purchasing, wastage and suppliers — used by the dashboard and the counter. */
export function InventoryScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const requested = params.get("tab") as Tab | null
  const tab: Tab = requested && TABS.includes(requested) ? requested : "stock"

  return (
    <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
      <TabsList>
        <TabsTrigger value="stock">Stock</TabsTrigger>
        <TabsTrigger value="purchases">Purchases</TabsTrigger>
        <TabsTrigger value="wastage">Wastage</TabsTrigger>
        <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
      </TabsList>
      <TabsContent value="stock" className="pt-4">
        <StockTab />
      </TabsContent>
      <TabsContent value="purchases" className="pt-4">
        <PurchasesTab />
      </TabsContent>
      <TabsContent value="wastage" className="pt-4">
        <WastageTab />
      </TabsContent>
      <TabsContent value="suppliers" className="pt-4">
        <SuppliersTab />
      </TabsContent>
    </Tabs>
  )
}
