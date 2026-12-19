"use client"

import { CounterShopApi } from "@/components/back-office/shop-api"
import { useCounter } from "@/components/counter/staff-session"
import type { Permission } from "@/lib/constants"

/** A scrolling, padded counter page with a title, shown only to people with `needs`. */
export function CounterPage({
  title,
  needs,
  children,
}: {
  title: string
  needs?: Permission
  children: React.ReactNode
}) {
  const { can } = useCounter()
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-3 md:p-5">
        <h1 className="text-xl font-semibold">{title}</h1>
        {needs && !can(needs) ? (
          <p className="text-muted-foreground">You don&apos;t have access to this. Ask a manager.</p>
        ) : (
          <CounterShopApi>{children}</CounterShopApi>
        )}
      </div>
    </div>
  )
}
