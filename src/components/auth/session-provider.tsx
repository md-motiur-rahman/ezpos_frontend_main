"use client"

import { useQueryClient } from "@tanstack/react-query"
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { refreshAccessToken, subscribeToAccessToken, getAccessToken } from "@/lib/api/client"
import * as authApi from "@/lib/api/endpoints/auth"
import type { Me } from "@/lib/api/types"
import type { Permission } from "@/lib/constants"

type Status = "loading" | "authenticated" | "anonymous"

// Only owners exist in the dashboard for now. Staff sessions (PIN login on the
// counter tablet) arrive with the till; the actor shape already allows them.
export type Actor = { type: "owner"; id: string } | { type: "staff"; id: string; permissions: Permission[] }

interface SessionValue {
  status: Status
  user: Me | null
  actor: Actor | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshUser: () => Promise<void>
  /** Actor-type first: the owner bypasses the permission system entirely. */
  can: (permission: Permission) => boolean
}

const SessionContext = createContext<SessionValue | null>(null)

/** Actor type first, then permission — the owner is never blocked. */
export function actorCan(actor: Actor | null, permission: Permission) {
  if (!actor) return false
  if (actor.type === "owner") return true
  return actor.permissions.includes(permission)
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<Status>("loading")
  const [user, setUser] = useState<Me | null>(null)

  const loadUser = useCallback(async () => {
    const me = await authApi.getMe()
    setUser(me)
    setStatus("authenticated")
  }, [])

  // Restore the session on first load from the HttpOnly refresh cookie.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const token = await refreshAccessToken()
      // Signed in by hand while this was waiting: that sign-in wins.
      if (cancelled || (!token && getAccessToken())) return
      if (!token) {
        setStatus("anonymous")
        return
      }
      try {
        await loadUser()
      } catch {
        if (!cancelled) setStatus("anonymous")
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loadUser])

  // If a refresh fails mid-session, the token is cleared — drop to signed-out.
  useEffect(
    () =>
      subscribeToAccessToken(() => {
        if (!getAccessToken()) {
          setUser(null)
          setStatus((current) => (current === "loading" ? current : "anonymous"))
        }
      }),
    []
  )

  const signIn = useCallback(
    async (email: string, password: string) => {
      await authApi.login({ email, password })
      queryClient.clear()
      await loadUser()
    },
    [loadUser, queryClient]
  )

  const signOut = useCallback(async () => {
    await authApi.logout().catch(() => undefined)
    queryClient.clear()
    setUser(null)
    setStatus("anonymous")
  }, [queryClient])

  const value = useMemo<SessionValue>(() => {
    const actor: Actor | null = user ? { type: "owner", id: user.id } : null
    return {
      status,
      user,
      actor,
      signIn,
      signOut,
      refreshUser: loadUser,
      can: (permission) => actorCan(actor, permission),
    }
  }, [status, user, signIn, signOut, loadUser])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const value = useContext(SessionContext)
  if (!value) throw new Error("useSession must be used inside <SessionProvider>")
  return value
}
