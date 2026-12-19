"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { ShopForm } from "@/components/business/shop-form"
import { ConfirmDialog, PageHeader } from "@/components/common"
import { Card, CardContent } from "@/components/ui/card"
import { useCompany } from "@/hooks/use-company"
import { createShop, type ShopInput } from "@/lib/api/endpoints/shops"
import { isApiError } from "@/lib/api/errors"
import { qk } from "@/lib/query-keys"

export default function NewShopPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: company } = useCompany()
  // Adding a shop mid-trial ends the trial — the API asks for explicit agreement (409).
  const [awaitingTrialConsent, setAwaitingTrialConsent] = useState<ShopInput | null>(null)

  async function finish(input: ShopInput) {
    const shop = await createShop(input)
    await queryClient.invalidateQueries({ queryKey: qk.shops })
    await queryClient.invalidateQueries({ queryKey: qk.company })
    toast.success(`${shop.name} created`)
    router.push(`/shops/${shop.id}`)
  }

  return (
    <>
      <PageHeader title="Add a shop" description="A new location, billed as its own shop." />
      <Card>
        <CardContent>
          <ShopForm
            prefillFrom={company}
            submitLabel="Create shop"
            onSubmit={async (input) => {
              try {
                await finish(input)
              } catch (err) {
                if (isApiError(err, 409) && err.serverMessage.includes("confirmTrialEnd")) {
                  setAwaitingTrialConsent(input)
                  return
                }
                throw err
              }
            }}
          />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={awaitingTrialConsent !== null}
        onOpenChange={(open) => !open && setAwaitingTrialConsent(null)}
        title="End your free trial today?"
        description="Adding a shop now ends your free trial immediately, and every active shop is charged from today."
        confirmLabel="End trial and add shop"
        onConfirm={async () => {
          if (awaitingTrialConsent) await finish({ ...awaitingTrialConsent, confirmTrialEnd: true })
        }}
      />
    </>
  )
}
