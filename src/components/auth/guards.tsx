"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"

import { FullPageSpinner } from "@/components/common"
import { useSession } from "./session-provider"

/** Signed-in owners only. Everyone else goes to /login and comes back after. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useSession()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    }
  }, [status, router, pathname])

  if (status !== "authenticated") return <FullPageSpinner />
  return <>{children}</>
}

/** Sign-in/register pages: already signed in → go to the app. */
export function RedirectIfAuthenticated({ children }: { children: React.ReactNode }) {
  const { status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === "authenticated") router.replace("/")
  }, [status, router])

  if (status !== "anonymous") return <FullPageSpinner />
  return <>{children}</>
}
