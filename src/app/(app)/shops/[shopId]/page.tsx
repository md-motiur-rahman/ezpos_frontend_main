"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { ShopForm } from "@/components/business/shop-form"
import { ConfirmDialog, ErrorState, FullPageSpinner, PageHeader } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useShops } from "@/hooks/use-company"
import { closeShop, getShop, updateShop } from "@/lib/api/endpoints/shops"
import { qk } from "@/lib/query-keys"

export default function ShopSettingsPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: shops } = useShops()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  const [confirmClose, setConfirmClose] = useState(false)

  if (shop.isPending) return <FullPageSpinner />
  if (shop.isError) return <ErrorState error={shop.error} onRetry={() => shop.refetch()} />
  const isLastShop = (shops?.length ?? 0) <= 1

  return (
    <>
      <PageHeader title={shop.data.name} description="Shop settings" />
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <ShopForm
            key={shop.data.updatedAt}
            initial={shop.data}
            submitLabel="Save changes"
            onSubmit={async (input) => {
              await updateShop(shopId, input)
              await queryClient.invalidateQueries({ queryKey: qk.shops })
              toast.success("Shop saved")
            }}
          />
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle>Close this shop</CardTitle>
          <CardDescription>
            The shop stops being billed and disappears from your list. Its past orders and records are kept.
            {isLastShop && " As your only shop, closing it also cancels your subscription at the end of this billing period."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setConfirmClose(true)}>
            Close shop
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={`Close ${shop.data.name}?`}
        description="This can't be undone from the dashboard."
        confirmLabel="Close shop"
        destructive
        requireText={shop.data.name}
        onConfirm={async () => {
          await closeShop(shopId)
          await queryClient.invalidateQueries({ queryKey: qk.shops })
          await queryClient.invalidateQueries({ queryKey: qk.company })
          toast.success("Shop closed")
          router.replace("/shops")
        }}
      />
    </>
  )
}
