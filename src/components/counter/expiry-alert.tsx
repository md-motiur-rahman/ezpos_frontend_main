"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertTriangle } from "lucide-react"
import Link from "next/link"

import { useCounter } from "@/components/counter/staff-session"
import { Button } from "@/components/ui/button"
import { listExpiredScans } from "@/lib/api/endpoints/back-office"
import { useConnectivity } from "@/lib/connectivity"

const CHECK_EVERY_MS = 5 * 60_000

/**
 * Out-of-date food, for whoever does food safety: a red header badge while
 * anything is past its use-by date — no pop-ups, by request. Shares its cache with the Food safety screen, so clearing an item
 * there updates this at once.
 */
export function ExpiryAlert() {
  const { session, run, can } = useCounter()
  const shopId = session!.staff.shopId
  const offline = useConnectivity() === "offline"
  const allowed = can("perform_health_safety")
  const expired = useQuery({
    queryKey: ["counter", shopId, "safety", "expired"],
    queryFn: () => run((token) => listExpiredScans(shopId, token)),
    enabled: allowed && !offline,
    refetchInterval: CHECK_EVERY_MS,
  })
  const count = expired.data?.length ?? 0
  if (!allowed || offline || count === 0) return null
  return (
    <Button
      variant="destructive"
      nativeButton={false}
      render={<Link href="/counter/safety" />}
      aria-label={`${count} item${count === 1 ? "" : "s"} out of date — open food safety`}
    >
      <AlertTriangle /> {count}
      <span className="hidden lg:inline">out of date</span>
    </Button>
  )
}
