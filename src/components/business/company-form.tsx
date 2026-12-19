"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { CompanyInput } from "@/lib/api/endpoints/company"
import { friendlyError } from "@/lib/api/errors"
import type { Company } from "@/lib/api/types"

const required = (label: string) => z.string().trim().min(1, `${label} is required`)

export const companySchema = z.object({
  name: required("Business name"),
  addressLine1: required("Address"),
  addressLine2: z.string().trim(),
  city: required("Town or city"),
  postcode: required("Postcode"),
  country: required("Country"),
  phone: required("Phone number"),
  vatNumber: z.string().trim(),
  companyNumber: z.string().trim(),
})
export type CompanyValues = z.infer<typeof companySchema>

export function companyToValues(company?: Company | null): CompanyValues {
  return {
    name: company?.name ?? "",
    addressLine1: company?.addressLine1 ?? "",
    addressLine2: company?.addressLine2 ?? "",
    city: company?.city ?? "",
    postcode: company?.postcode ?? "",
    country: company?.country ?? "United Kingdom",
    phone: company?.phone ?? "",
    vatNumber: company?.vatNumber ?? "",
    companyNumber: company?.companyNumber ?? "",
  }
}

/** Optional text left blank is omitted, never sent as "". */
export function valuesToCompanyInput(values: CompanyValues): CompanyInput {
  return {
    name: values.name,
    addressLine1: values.addressLine1,
    addressLine2: values.addressLine2 || undefined,
    city: values.city,
    postcode: values.postcode,
    country: values.country,
    phone: values.phone,
    vatNumber: values.vatNumber || undefined,
    companyNumber: values.companyNumber || undefined,
  }
}

export function CompanyForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Company | null
  submitLabel: string
  onSubmit: (values: CompanyValues) => Promise<unknown>
}) {
  const [error, setError] = useState<string | null>(null)
  const form = useForm<CompanyValues>({ resolver: zodResolver(companySchema), defaultValues: companyToValues(initial) })
  const { errors, isSubmitting, isDirty } = form.formState

  async function submit(values: CompanyValues) {
    setError(null)
    try {
      await onSubmit(values)
      form.reset(values)
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  return (
    <form onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-5" noValidate>
      <FormRow id="name" label="Business name" error={errors.name}>
        <Input id="name" autoComplete="organization" {...form.register("name")} />
      </FormRow>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow id="addressLine1" label="Address" error={errors.addressLine1}>
          <Input id="addressLine1" autoComplete="address-line1" {...form.register("addressLine1")} />
        </FormRow>
        <FormRow id="addressLine2" label="Address line 2 (optional)" error={errors.addressLine2}>
          <Input id="addressLine2" autoComplete="address-line2" {...form.register("addressLine2")} />
        </FormRow>
        <FormRow id="city" label="Town or city" error={errors.city}>
          <Input id="city" autoComplete="address-level2" {...form.register("city")} />
        </FormRow>
        <FormRow id="postcode" label="Postcode" error={errors.postcode}>
          <Input id="postcode" autoComplete="postal-code" {...form.register("postcode")} />
        </FormRow>
        <FormRow id="country" label="Country" error={errors.country}>
          <Input id="country" autoComplete="country-name" {...form.register("country")} />
        </FormRow>
        <FormRow id="phone" label="Phone" error={errors.phone}>
          <Input id="phone" type="tel" autoComplete="tel" {...form.register("phone")} />
        </FormRow>
        <FormRow id="vatNumber" label="VAT number (optional)" error={errors.vatNumber}>
          <Input id="vatNumber" {...form.register("vatNumber")} />
        </FormRow>
        <FormRow id="companyNumber" label="Company number (optional)" error={errors.companyNumber}>
          <Input id="companyNumber" {...form.register("companyNumber")} />
        </FormRow>
      </div>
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
