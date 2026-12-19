"use client"

import { createContext, useContext, useMemo } from "react"

import { useCounter } from "@/components/counter/staff-session"
import type { Permission } from "@/lib/constants"

// Back-of-house screens are built once and shown in two places: the owner
// dashboard (owner token, every permission) and the counter tablet (a staff
// session, gated by that person's permissions). This context is the only thing
// that differs between the two, so the screens never need to know which one
// they're in beyond `actor`.

export interface ShopApi {
  shopId: string
  actor: "owner" | "staff"
  /** The signed-in staff member's id; null for the owner. */
  staffId: string | null
  /** Runs an endpoint with the right credentials (pass the token through as its last argument). */
  call: <T>(fn: (token: string | undefined) => Promise<T>) => Promise<T>
  can: (permission: Permission) => boolean
  /** Query key under this context's cache root (["shops", id] or ["counter", id]), so owner and staff data never mix. */
  key: (...parts: string[]) => readonly string[]
}

const ShopApiContext = createContext<ShopApi | null>(null)

export function OwnerShopApi({ shopId, children }: { shopId: string; children: React.ReactNode }) {
  const value = useMemo<ShopApi>(
    () => ({
      shopId,
      actor: "owner",
      staffId: null,
      call: (fn) => fn(undefined),
      can: () => true,
      key: (...parts) => ["shops", shopId, ...parts],
    }),
    [shopId]
  )
  return <ShopApiContext.Provider value={value}>{children}</ShopApiContext.Provider>
}

export function CounterShopApi({ children }: { children: React.ReactNode }) {
  const { session, run, can } = useCounter()
  const shopId = session!.staff.shopId
  const staffId = session!.staff.id
  const value = useMemo<ShopApi>(
    () => ({
      shopId,
      actor: "staff",
      staffId,
      call: (fn) => run((token) => fn(token)),
      can,
      key: (...parts) => ["counter", shopId, ...parts],
    }),
    [shopId, staffId, run, can]
  )
  return <ShopApiContext.Provider value={value}>{children}</ShopApiContext.Provider>
}

export function useShopApi() {
  const value = useContext(ShopApiContext)
  if (!value) throw new Error("useShopApi must be used inside <OwnerShopApi> or <CounterShopApi>")
  return value
}
