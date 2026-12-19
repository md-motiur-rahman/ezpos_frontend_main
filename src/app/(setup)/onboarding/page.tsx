"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Check, CreditCard, Store, Building } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { CompanyForm, valuesToCompanyInput } from "@/components/business/company-form"
import { ShopForm } from "@/components/business/shop-form"
import { ErrorState, FullPageSpinner, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { onboardingStep, useCompany, useShops, type OnboardingStep } from "@/hooks/use-company"
import {
  createBillingCheckoutSession,
  createCompany,
  setBusinessType,
  setCardPaymentMode,
} from "@/lib/api/endpoints/company"
import { createShop } from "@/lib/api/endpoints/shops"
import { friendlyError } from "@/lib/api/errors"
import type { Company } from "@/lib/api/types"
import type { BusinessType, CardPaymentMode } from "@/lib/constants"
import { qk } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

const STEPS: { key: OnboardingStep; label: string }[] = [
  { key: "company", label: "Business" },
  { key: "business-type", label: "Setup" },
  { key: "payment", label: "Payment" },
  { key: "first-shop", label: "First shop" },
]

function Progress({ current }: { current: OnboardingStep }) {
  const index = STEPS.findIndex((s) => s.key === current)
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Setup progress">
      {STEPS.map((step, i) => (
        <li key={step.key} className="flex flex-col gap-2">
          <div className={cn("h-1.5 rounded-full", i <= index ? "bg-primary" : "bg-muted")} />
          <span
            className={cn("text-sm", i === index ? "font-medium" : "text-muted-foreground")}
            aria-current={i === index ? "step" : undefined}
          >
            {i < index && <Check className="mr-1 inline size-4" />}
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  )
}

function ChoiceCard({
  selected,
  onSelect,
  title,
  description,
}: {
  selected: boolean
  onSelect: () => void
  title: string
  description: string
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex min-h-24 flex-col items-start gap-1 rounded-xl border p-5 text-left transition-colors",
        selected ? "border-primary ring-2 ring-primary/20" : "hover:bg-muted/50"
      )}
    >
      <span className="font-medium">{title}</span>
      <span className="text-sm text-muted-foreground">{description}</span>
    </button>
  )
}

function BusinessTypeStep({ company }: { company: Company }) {
  const queryClient = useQueryClient()
  const [type, setType] = useState<BusinessType | null>(company.businessType)
  const [mode, setMode] = useState<CardPaymentMode>(company.cardPaymentMode)
  const mutation = useMutation({
    mutationFn: async () => {
      if (!type) return
      await setBusinessType(type)
      if (mode !== company.cardPaymentMode) await setCardPaymentMode(mode)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.company }),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">How is your business set up?</CardTitle>
        <CardDescription>You can change these later in company settings.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-medium">Number of locations</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              selected={type === "single"}
              onSelect={() => setType("single")}
              title="One shop"
              description="A single café, restaurant or kiosk."
            />
            <ChoiceCard
              selected={type === "chain"}
              onSelect={() => setType("chain")}
              title="Several shops"
              description="A chain sharing one menu, with per-shop prices."
            />
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-medium">Card payments</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              selected={mode === "platform"}
              onSelect={() => setMode("platform")}
              title="Through EzPOS"
              description="Cards are taken through EzPOS's payment provider."
            />
            <ChoiceCard
              selected={mode === "own"}
              onSelect={() => setMode("own")}
              title="My own card terminal"
              description="You already have a bank card machine. EzPOS just records card sales."
            />
          </div>
        </fieldset>
        <FormError message={mutation.error ? friendlyError(mutation.error) : null} />
        <div className="flex justify-end">
          <Button size="lg" disabled={!type || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <Spinner />}
            Continue
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function PaymentStep() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function addCard() {
    setError(null)
    setPending(true)
    try {
      const { url } = await createBillingCheckoutSession()
      window.location.assign(url) // Stripe's hosted page; it returns to /billing
    } catch (err) {
      setError(friendlyError(err))
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Add a payment card</CardTitle>
        <CardDescription>
          Your first shop starts with a free trial. A card is needed before the trial starts so your shops keep
          running afterwards — you won&apos;t be charged until the trial ends.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          You&apos;ll enter the card on Stripe&apos;s secure page, then come straight back here.
        </p>
        <FormError message={error} />
        <div className="flex justify-end">
          <Button size="lg" onClick={addCard} disabled={pending}>
            {pending ? <Spinner /> : <CreditCard />}
            Add a card with Stripe
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default function OnboardingPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const company = useCompany()
  const shops = useShops(company.data != null)

  const ready = company.isSuccess && (company.data === null || shops.isSuccess)
  const step = ready ? onboardingStep(company.data, shops.data?.length ?? 0) : undefined

  useEffect(() => {
    if (step === null) router.replace("/")
  }, [step, router])

  if (company.isError) return <ErrorState error={company.error} onRetry={() => company.refetch()} />
  if (shops.isError) return <ErrorState error={shops.error} onRetry={() => shops.refetch()} />
  if (!step) return <FullPageSpinner />

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Set up your business</h1>
        <p className="text-muted-foreground">A few details and you&apos;re ready to start taking orders.</p>
      </div>
      <Progress current={step} />

      {step === "company" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Building className="size-5" /> Your business
            </CardTitle>
            <CardDescription>The company that owns your shops. Used on invoices.</CardDescription>
          </CardHeader>
          <CardContent>
            <CompanyForm
              submitLabel="Continue"
              onSubmit={async (values) => {
                await createCompany(valuesToCompanyInput(values))
                await queryClient.invalidateQueries({ queryKey: qk.company })
              }}
            />
          </CardContent>
        </Card>
      )}

      {step === "business-type" && company.data && <BusinessTypeStep company={company.data} />}

      {step === "payment" && <PaymentStep />}

      {step === "first-shop" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Store className="size-5" /> Your first shop
            </CardTitle>
            <CardDescription>Your free trial starts when this shop is created.</CardDescription>
          </CardHeader>
          <CardContent>
            <ShopForm
              prefillFrom={company.data}
              submitLabel="Create shop and finish"
              onSubmit={async (input) => {
                await createShop(input)
                await queryClient.invalidateQueries({ queryKey: qk.shops })
                await queryClient.invalidateQueries({ queryKey: qk.company })
              }}
            />
          </CardContent>
        </Card>
      )}
    </>
  )
}
