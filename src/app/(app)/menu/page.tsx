"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense } from "react"

import { FullPageSpinner, PageHeader } from "@/components/common"
import { CategoriesTab } from "@/components/menu/categories-tab"
import { ExtrasTab } from "@/components/menu/extras-tab"
import { ItemsTab } from "@/components/menu/items-tab"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const TABS = ["items", "categories", "extras"] as const
type Tab = (typeof TABS)[number]

function MasterMenu() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const requested = params.get("tab") as Tab | null
  const tab: Tab = requested && TABS.includes(requested) ? requested : "items"
  const setTab = (next: Tab) => router.replace(`${pathname}?tab=${next}`, { scroll: false })

  return (
    <>
      <PageHeader
        title="Master menu"
        description="Shared by every shop. Each shop can change prices or switch items off from its own shop menu."
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="items">Items</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="extras">Extras</TabsTrigger>
        </TabsList>
        <TabsContent value="items" className="pt-4">
          <ItemsTab onGoToCategories={() => setTab("categories")} />
        </TabsContent>
        <TabsContent value="categories" className="pt-4">
          <CategoriesTab />
        </TabsContent>
        <TabsContent value="extras" className="pt-4">
          <ExtrasTab />
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function MasterMenuPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <MasterMenu />
    </Suspense>
  )
}
