"use client"

import { useQueryClient } from "@tanstack/react-query"
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { getOwnPermissions, staffLogin, staffLogout } from "@/lib/api/endpoints/counter"
import { isApiError } from "@/lib/api/errors"
import type { StaffSession } from "@/lib/api/types"
import type { Permission } from "@/lib/constants"

// The counter tablet's sign-in. Deliberately separate from the owner session:
// both ride `Authorization: Bearer`, so sharing a slot would eventually send a
// staff token to an owner-only route. Kept in sessionStorage so a reload mid-
// shift doesn't log the person out; closing the tab does. Staff sessions have
// no refresh — when one expires, the person enters their PIN again.

const STORAGE_KEY = "ezpos.counter.session"
// Last known permissions, so a reload while offline can keep the till running.
const PERMISSIONS_KEY = "ezpos.counter.permissions"

type Status = "loading" | "signed-in" | "signed-out"

interface CounterValue {
  status: Status
  session: StaffSession | null
  permissions: Permission[]
  /** Why the last session ended, shown on the PIN pad. */
  endedReason: string | null
  signIn: (staffIdCode: string, pin: string) => Promise<void>
  signOut: (reason?: string) => Promise<void>
  can: (permission: Permission) => boolean
  /** Runs a counter API call with this session's token; a 401 ends the session. */
  run: <T>(call: (token: string, shopId: string) => Promise<T>) => Promise<T>
}

const CounterContext = createContext<CounterValue | null>(null)

function readStored(): StaffSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StaffSession) : null
  } catch {
    return null
  }
}

function writeStored(session: StaffSession | null) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked — the session just won't survive a reload.
  }
}

export function StaffSessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<Status>("loading")
  const [session, setSession] = useState<StaffSession | null>(null)
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [endedReason, setEndedReason] = useState<string | null>(null)

  const end = useCallback(
    (reason: string | null) => {
      writeStored(null)
      try {
        sessionStorage.removeItem(PERMISSIONS_KEY)
      } catch {
        // Storage blocked — nothing to clear.
      }
      setSession(null)
      setPermissions([])
      setEndedReason(reason)
      setStatus("signed-out")
      queryClient.removeQueries({ queryKey: ["counter"] })
    },
    [queryClient]
  )

  const activate = useCallback(async (next: StaffSession) => {
    let granted: Permission[]
    try {
      granted = (await getOwnPermissions(next.sessionToken, next.staff.id)).permissions
      try {
        sessionStorage.setItem(PERMISSIONS_KEY, JSON.stringify(granted))
      } catch {
        // Storage blocked — the session just can't be restored offline.
      }
    } catch (error) {
      // Offline (server unreachable) after a reload: carry on with what this
      // person could do last time. Anything else — a 401 — still ends it.
      const saved = isApiError(error, 0) ? sessionStorage.getItem(PERMISSIONS_KEY) : null
      if (!saved) throw error
      granted = JSON.parse(saved) as Permission[]
    }
    writeStored(next)
    setSession(next)
    setPermissions(granted)
    setEndedReason(null)
    setStatus("signed-in")
  }, [])

  // Restore a session that's still valid after a reload.
  useEffect(() => {
    ;(async () => {
      const stored = readStored()
      if (!stored) {
        setStatus("signed-out")
        return
      }
      try {
        await activate(stored)
      } catch {
        end("Your session ended. Sign in again.")
      }
    })()
  }, [activate, end])

  const signIn = useCallback(
    async (staffIdCode: string, pin: string) => {
      const next = await staffLogin(staffIdCode, pin)
      await activate(next)
    },
    [activate]
  )

  const signOut = useCallback(
    async (reason?: string) => {
      if (session) await staffLogout(session.sessionToken).catch(() => undefined)
      end(reason ?? null)
    },
    [session, end]
  )

  const run = useCallback(
    async <T,>(call: (token: string, shopId: string) => Promise<T>) => {
      if (!session) throw new Error("Not signed in")
      try {
        return await call(session.sessionToken, session.staff.shopId)
      } catch (error) {
        if (isApiError(error, 401)) end("Your session ended. Sign in again.")
        // A till change refused because you're off shift (clocked out
        // elsewhere): re-check, so the clock-in screen appears.
        if (isApiError(error, 409)) void queryClient.invalidateQueries({ queryKey: ["counter", session.staff.shopId, "clock"] })
        throw error
      }
    },
    [session, end, queryClient]
  )

  const value = useMemo<CounterValue>(
    () => ({
      status,
      session,
      permissions,
      endedReason,
      signIn,
      signOut,
      can: (permission) => permissions.includes(permission),
      run,
    }),
    [status, session, permissions, endedReason, signIn, signOut, run]
  )

  return <CounterContext.Provider value={value}>{children}</CounterContext.Provider>
}

export function useCounter() {
  const value = useContext(CounterContext)
  if (!value) throw new Error("useCounter must be used inside <StaffSessionProvider>")
  return value
}
