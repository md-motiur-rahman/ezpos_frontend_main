"use client"

import Link from "next/link"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { billingState, useCompany } from "@/hooks/use-company"
import { formatDate } from "@/lib/format"

// Derived from subscriptionStatus + gracePeriodEndsAt — the API has no
// "locked" flag. Only shown when something actually needs the owner's action.
export function BillingBanner() {
  const { data: company } = useCompany()
  if (!company) return null
  const { locked, inGrace } = billingState(company)

  if (locked) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Billing is locked</AlertTitle>
        <AlertDescription>
          A payment failed and the grace period has ended. Your shops keep working for viewing, but you
          can&apos;t add shops, add-ons or make shop changes until billing is fixed.{" "}
          <Link className="font-medium underline underline-offset-4" href="/billing">
            Fix billing
          </Link>
        </AlertDescription>
      </Alert>
    )
  }

  if (inGrace) {
    return (
      <Alert>
        <AlertTitle>A payment didn&apos;t go through</AlertTitle>
        <AlertDescription>
          Update your card before {formatDate(company.gracePeriodEndsAt)} to avoid billing being locked.{" "}
          <Link className="font-medium underline underline-offset-4" href="/billing">
            Go to billing
          </Link>
        </AlertDescription>
      </Alert>
    )
  }

  return null
}
