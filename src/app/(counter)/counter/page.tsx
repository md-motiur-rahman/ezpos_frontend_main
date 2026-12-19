"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

import { FullPageSpinner } from "@/components/common"
import { useCounter } from "@/components/counter/staff-session"

/** Send each person to the screen their role uses: the till, the kitchen, or their rota. */
export default function CounterHome() {
  const { status, can } = useCounter()
  const router = useRouter()

  useEffect(() => {
    if (status !== "signed-in") return
    if (can("access_till")) router.replace("/counter/till")
    else if (can("view_kds")) router.replace("/counter/kitchen")
    else router.replace("/counter/rota")
  }, [status, can, router])

  return <FullPageSpinner />
}
