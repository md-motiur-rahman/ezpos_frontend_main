"use client"

import { useQuery } from "@tanstack/react-query"

import { isApiError } from "@/lib/api/errors"
import { getMyCompany } from "@/lib/api/endpoints/company"
import { listShops } from "@/lib/api/endpoints/shops"
import type { Company } from "@/lib/api/types"
import { qk } from "@/lib/query-keys"

/** The owner's company, or null if they haven't created one yet (API 404). */
export function useCompany() {
  return useQuery({
    queryKey: qk.company,
    queryFn: async (): Promise<Company | null> => {
      try {
        return await getMyCompany()
      } catch (error) {
        if (isApiError(error, 404)) return null
        throw error
      }
    },
  })
}

export function useShops(enabled = true) {
  return useQuery({ queryKey: qk.shops, queryFn: listShops, enabled })
}

/**
 * There is no isBillingLocked flag in the API — it's derived. Locked means the
 * subscription has lapsed and its grace period is over. Only adding shops,
 * add-ons and some shop-floor writes are blocked; viewing stays open.
 */
// Mirrors the backend's billing.access.js isBillingLocked() exactly.
export function billingState(company: Company | null | undefined) {
  if (!company) return { locked: false, inGrace: false }
  const status = company.subscriptionStatus
  if (status === "canceled" || status === "unpaid") return { locked: true, inGrace: false }
  if (status !== "past_due" || !company.gracePeriodEndsAt) return { locked: false, inGrace: false }
  const graceOver = new Date(company.gracePeriodEndsAt).getTime() < Date.now()
  return { locked: graceOver, inGrace: !graceOver }
}

/** Where the onboarding flow should resume, or null once setup is complete. */
export type OnboardingStep = "company" | "business-type" | "payment" | "first-shop"

export function onboardingStep(company: Company | null | undefined, shopCount: number): OnboardingStep | null {
  if (!company) return "company"
  if (!company.businessType) return "business-type"
  if (shopCount === 0 && !company.hasPaymentMethod) return "payment"
  if (shopCount === 0) return "first-shop"
  return null
}
