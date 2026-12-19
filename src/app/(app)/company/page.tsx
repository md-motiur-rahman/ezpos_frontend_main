"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"

import { CompanyForm, valuesToCompanyInput } from "@/components/business/company-form"
import { ConfirmDialog, ErrorState, FullPageSpinner, PageHeader } from "@/components/common"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useCompany, useShops } from "@/hooks/use-company"
import { setBusinessType, setCardPaymentMode, updateMyCompany } from "@/lib/api/endpoints/company"
import type { BusinessType, CardPaymentMode } from "@/lib/constants"
import { qk } from "@/lib/query-keys"

const BUSINESS_TYPE_COPY: Record<BusinessType, string> = { single: "One shop", chain: "Several shops (chain)" }
const CARD_MODE_COPY: Record<CardPaymentMode, string> = {
  platform: "Cards through EzPOS",
  own: "Own card terminal",
}

export default function CompanyPage() {
  const queryClient = useQueryClient()
  const company = useCompany()
  const { data: shops } = useShops()
  const [pendingType, setPendingType] = useState<BusinessType | null>(null)
  const [pendingMode, setPendingMode] = useState<CardPaymentMode | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.company })
  const typeMutation = useMutation({
    mutationFn: setBusinessType,
    onSuccess: () => {
      toast.success("Business type updated")
      refresh()
    },
  })
  const modeMutation = useMutation({
    mutationFn: setCardPaymentMode,
    onSuccess: () => {
      toast.success("Card payments updated")
      refresh()
    },
  })

  if (company.isPending) return <FullPageSpinner />
  if (company.isError || !company.data) return <ErrorState error={company.error} onRetry={() => company.refetch()} />
  const c = company.data
  const otherType: BusinessType = c.businessType === "chain" ? "single" : "chain"
  const otherMode: CardPaymentMode = c.cardPaymentMode === "platform" ? "own" : "platform"

  return (
    <>
      <PageHeader title="Company" description="Your business details and how it's set up." />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Locations</CardTitle>
            <CardDescription>
              Currently: <Badge variant="secondary">{c.businessType ? BUSINESS_TYPE_COPY[c.businessType] : "Not set"}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => setPendingType(otherType)}>
              Switch to {BUSINESS_TYPE_COPY[otherType].toLowerCase()}
            </Button>
            {otherType === "single" && (shops?.length ?? 0) > 1 && (
              <p className="mt-2 text-sm text-muted-foreground">Close shops down to one before switching.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Card payments</CardTitle>
            <CardDescription>
              Currently: <Badge variant="secondary">{CARD_MODE_COPY[c.cardPaymentMode]}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => setPendingMode(otherMode)}>
              Switch to {CARD_MODE_COPY[otherMode].toLowerCase()}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Business details</CardTitle>
        </CardHeader>
        <CardContent>
          <CompanyForm
            initial={c}
            submitLabel="Save changes"
            onSubmit={async (values) => {
              await updateMyCompany(valuesToCompanyInput(values))
              await refresh()
              toast.success("Company details saved")
            }}
          />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pendingType !== null}
        onOpenChange={(open) => !open && setPendingType(null)}
        title={`Switch to ${pendingType ? BUSINESS_TYPE_COPY[pendingType].toLowerCase() : ""}?`}
        description={
          pendingType === "single"
            ? "A single-shop business can only have one shop."
            : "You'll be able to add more shops. Each shop is billed separately."
        }
        confirmLabel="Switch"
        onConfirm={() => pendingType && typeMutation.mutateAsync(pendingType)}
      />
      <ConfirmDialog
        open={pendingMode !== null}
        onOpenChange={(open) => !open && setPendingMode(null)}
        title="Change how cards are taken?"
        description={
          pendingMode === "own"
            ? "Card sales will be recorded only — your own bank terminal takes the money. Past card payments are still refunded the way they were taken."
            : "Card sales will be charged through EzPOS's payment provider. Past card payments are still refunded the way they were taken."
        }
        confirmLabel="Change"
        onConfirm={() => pendingMode && modeMutation.mutateAsync(pendingMode)}
      />
    </>
  )
}
