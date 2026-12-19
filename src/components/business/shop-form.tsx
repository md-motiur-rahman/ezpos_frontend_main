"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import type { ShopInput } from "@/lib/api/endpoints/shops"
import { friendlyError } from "@/lib/api/errors"
import type { Company, Shop } from "@/lib/api/types"

const required = (label: string) => z.string().trim().min(1, `${label} is required`)

const shopSchema = z.object({
  name: required("Shop name"),
  addressLine1: required("Address"),
  addressLine2: z.string().trim(),
  city: required("Town or city"),
  postcode: required("Postcode"),
  country: required("Country"),
  phone: required("Phone number"),
  vatRegistered: z.boolean(),
  defaultVatRate: z
    .string()
    .trim()
    .refine((v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100), {
      message: "Enter a rate between 0 and 100",
    }),
  rotaEnabled: z.boolean(),
  kdsEnabled: z.boolean(),
})
// The API silently charges 0% when a VAT-registered shop has no rate, and
// can't clear a rate once set — so require one up front (0 is allowed).
.refine((v) => !v.vatRegistered || v.defaultVatRate !== "", {
  message: "Enter the VAT rate (use 0 for zero-rated)",
  path: ["defaultVatRate"],
})
type ShopValues = z.infer<typeof shopSchema>

function toValues(shop?: Shop | null, prefill?: Company | null): ShopValues {
  return {
    name: shop?.name ?? "",
    addressLine1: shop?.addressLine1 ?? prefill?.addressLine1 ?? "",
    addressLine2: shop?.addressLine2 ?? prefill?.addressLine2 ?? "",
    city: shop?.city ?? prefill?.city ?? "",
    postcode: shop?.postcode ?? prefill?.postcode ?? "",
    country: shop?.country ?? prefill?.country ?? "United Kingdom",
    phone: shop?.phone ?? prefill?.phone ?? "",
    vatRegistered: shop?.vatRegistered ?? true,
    defaultVatRate: shop ? (shop.defaultVatRate === null ? "" : String(shop.defaultVatRate)) : "20",
    rotaEnabled: shop?.rotaEnabled ?? true,
    kdsEnabled: shop?.kdsEnabled ?? true,
  }
}

function toInput(values: ShopValues): ShopInput {
  return {
    name: values.name,
    addressLine1: values.addressLine1,
    addressLine2: values.addressLine2 || undefined,
    city: values.city,
    postcode: values.postcode,
    country: values.country,
    phone: values.phone,
    vatRegistered: values.vatRegistered,
    defaultVatRate: values.defaultVatRate === "" ? undefined : Number(values.defaultVatRate),
    rotaEnabled: values.rotaEnabled,
    kdsEnabled: values.kdsEnabled,
  }
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-4 has-data-checked:border-primary"
    >
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5" />
      <span className="flex flex-col gap-0.5">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
    </label>
  )
}

export function ShopForm({
  initial,
  prefillFrom,
  submitLabel,
  onSubmit,
}: {
  initial?: Shop | null
  /** New shops start with the company's address filled in. */
  prefillFrom?: Company | null
  submitLabel: string
  onSubmit: (input: ShopInput) => Promise<unknown>
}) {
  const [error, setError] = useState<string | null>(null)
  const form = useForm<ShopValues>({
    resolver: zodResolver(shopSchema),
    defaultValues: toValues(initial, prefillFrom),
  })
  const { errors, isSubmitting, isDirty } = form.formState
  const vatRegistered = useWatch({ control: form.control, name: "vatRegistered" })

  async function submit(values: ShopValues) {
    setError(null)
    try {
      await onSubmit(toInput(values))
      form.reset(values)
    } catch (err) {
      setError(friendlyError(err, "billing"))
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-5" noValidate>
      <FormRow id="shop-name" label="Shop name" description="What staff and customers call this location." error={errors.name}>
        <Input id="shop-name" {...form.register("name")} />
      </FormRow>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow id="shop-address1" label="Address" error={errors.addressLine1}>
          <Input id="shop-address1" {...form.register("addressLine1")} />
        </FormRow>
        <FormRow id="shop-address2" label="Address line 2 (optional)" error={errors.addressLine2}>
          <Input id="shop-address2" {...form.register("addressLine2")} />
        </FormRow>
        <FormRow id="shop-city" label="Town or city" error={errors.city}>
          <Input id="shop-city" {...form.register("city")} />
        </FormRow>
        <FormRow id="shop-postcode" label="Postcode" error={errors.postcode}>
          <Input id="shop-postcode" {...form.register("postcode")} />
        </FormRow>
        <FormRow id="shop-country" label="Country" error={errors.country}>
          <Input id="shop-country" {...form.register("country")} />
        </FormRow>
        <FormRow id="shop-phone" label="Phone" error={errors.phone}>
          <Input id="shop-phone" type="tel" {...form.register("phone")} />
        </FormRow>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">VAT</legend>
        <Controller
          control={form.control}
          name="vatRegistered"
          render={({ field }) => (
            <ToggleRow
              id="shop-vat"
              label="This shop is VAT-registered"
              description="Orders will show VAT included in their totals."
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {vatRegistered && (
          <FormRow id="shop-vat-rate" label="VAT rate (%)" error={errors.defaultVatRate}>
            <Input id="shop-vat-rate" inputMode="decimal" className="sm:max-w-40" {...form.register("defaultVatRate")} />
          </FormRow>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">Features</legend>
        <Controller
          control={form.control}
          name="rotaEnabled"
          render={({ field }) => (
            <ToggleRow
              id="shop-rota"
              label="Staff rota"
              description="Schedule shifts, swaps and clock-in for this shop."
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={form.control}
          name="kdsEnabled"
          render={({ field }) => (
            <ToggleRow
              id="shop-kds"
              label="Kitchen screen"
              description="This shop uses a kitchen display for orders."
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </fieldset>

      <FormError message={error} />
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={isSubmitting || (!!initial && !isDirty)}>
          {isSubmitting && <Spinner />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
