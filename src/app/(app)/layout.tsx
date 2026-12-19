"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"

import { RequireAuth } from "@/components/auth/guards"
import { ErrorState, FullPageSpinner } from "@/components/common"
import { AppShell } from "@/components/shell/app-shell"
import { onboardingStep, useCompany, useShops } from "@/hooks/use-company"

// Pages that must stay reachable before setup is finished.
const SETUP_EXEMPT = ["/billing", "/account"]

function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const company = useCompany()
  const shops = useShops(company.data != null)

  const step =
    company.isSuccess && (company.data === null || shops.isSuccess)
      ? onboardingStep(company.data, shops.data?.length ?? 0)
      : undefined
  const exempt = SETUP_EXEMPT.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  useEffect(() => {
    if (step && !exempt) router.replace("/onboarding")
  }, [step, exempt, router])

  if (company.isError) return <ErrorState error={company.error} onRetry={() => company.refetch()} />
  if (step === undefined || (step && !exempt)) return <FullPageSpinner />
  return <>{children}</>
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <OnboardingGate>
        <AppShell>{children}</AppShell>
      </OnboardingGate>
    </RequireAuth>
  )
}
