"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { ShopForm } from "@/components/business/shop-form"
import { ConfirmDialog, ErrorState, FullPageSpinner, PageHeader } from "@/components/common"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { billingState, useCompany, useShops } from "@/hooks/use-company"
import { activateAddon, closeShop, deactivateAddon, getShop, listAddons, updateShop } from "@/lib/api/endpoints/shops"
import { ADDON_LABELS, ADDON_TYPES, type AddonType } from "@/lib/constants"
import { qk } from "@/lib/query-keys"

function AddonsCard({ shopId, locked }: { shopId: string; locked: boolean }) {
  const queryClient = useQueryClient()
  const addons = useQuery({ queryKey: qk.addons(shopId), queryFn: () => listAddons(shopId) })
  const [pending, setPending] = useState<{ type: AddonType; turnOn: boolean } | null>(null)
  const toggle = useMutation({
    mutationFn: async ({ type, turnOn }: { type: AddonType; turnOn: boolean }): Promise<void> => {
      if (turnOn) await activateAddon(shopId, type)
      else await deactivateAddon(shopId, type)
    },
    onSuccess: (_, { turnOn }) => {
      toast.success(turnOn ? "Add-on switched on" : "Add-on switched off")
      queryClient.invalidateQueries({ queryKey: qk.addons(shopId) })
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add-ons</CardTitle>
        <CardDescription>Extra features billed per shop.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {addons.isError && <ErrorState error={addons.error} onRetry={() => addons.refetch()} />}
        {ADDON_TYPES.map((type) => {
          const active = addons.data?.some((a) => a.addonType === type) ?? false
          return (
            <div key={type} className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-1">
                <span className="flex items-center gap-2 font-medium">
                  {ADDON_LABELS[type].label}
                  {active && <Badge variant="secondary">On</Badge>}
                </span>
                <span className="text-sm text-muted-foreground">{ADDON_LABELS[type].description}</span>
              </div>
              <Button
                variant={active ? "outline" : "default"}
                disabled={addons.isPending || (!active && locked)}
                onClick={() => setPending({ type, turnOn: !active })}
              >
                {active ? "Switch off" : "Switch on"}
              </Button>
            </div>
          )
        })}
      </CardContent>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.turnOn ? "Switch on this add-on?" : "Switch off this add-on?"}
        description={
          pending?.turnOn
            ? "It's added to your subscription and billed from your next invoice."
            : "It's removed from your subscription. There's no refund for the rest of this billing period."
        }
        confirmLabel={pending?.turnOn ? "Switch on" : "Switch off"}
        onConfirm={() => pending && toggle.mutateAsync(pending)}
      />
    </Card>
  )
}

export default function ShopSettingsPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: company } = useCompany()
  const { data: shops } = useShops()
  const shop = useQuery({ queryKey: qk.shop(shopId), queryFn: () => getShop(shopId) })
  const [confirmClose, setConfirmClose] = useState(false)
  const { locked } = billingState(company)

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

      <AddonsCard shopId={shopId} locked={locked} />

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
