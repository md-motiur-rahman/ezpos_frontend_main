import type { BusinessType, CardPaymentMode } from "@/lib/constants"
import { api } from "../client"
import type { Company, DashboardSummary, Invoice } from "../types"

export interface CompanyInput {
  name: string
  addressLine1: string
  addressLine2?: string
  city: string
  postcode: string
  country: string
  phone: string
  vatNumber?: string
  companyNumber?: string
}

export const getMyCompany = () => api<Company>("/api/companies/mine")

export const createCompany = (input: CompanyInput) =>
  api<Company>("/api/companies", { method: "POST", body: input })

export const updateMyCompany = (input: Partial<CompanyInput>) =>
  api<Company>("/api/companies/mine", { method: "PATCH", body: input })

export const setBusinessType = (businessType: BusinessType) =>
  api<Company>("/api/companies/mine/business-type", { method: "POST", body: { businessType } })

export const setCardPaymentMode = (cardPaymentMode: CardPaymentMode) =>
  api<Company>("/api/companies/mine/card-payment-mode", {
    method: "POST",
    body: { cardPaymentMode },
  })

/** Starts Stripe's hosted "add a card" page; returns the URL to send the owner to. */
export const createBillingCheckoutSession = () =>
  api<{ url: string }>("/api/companies/mine/billing/checkout-session", { method: "POST" })

export const getBillingHistory = (limit = 10) =>
  api<{ invoices: Invoice[]; hasMore: boolean }>("/api/companies/mine/billing-history", {
    query: { limit },
  })

export const getDashboardSummary = (days = 14) =>
  api<DashboardSummary>("/api/companies/mine/dashboard-summary", { query: { days } })
