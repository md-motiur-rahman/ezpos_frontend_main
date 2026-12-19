// The one place the app talks to the EzPOS API.
//
// Owner auth: a 15-minute JWT access token kept ONLY in memory, plus a
// rotating refresh token the API stores in an HttpOnly cookie (path
// /api/auth) — JavaScript never sees it. Refresh rotates the cookie, so two
// concurrent refreshes would invalidate each other: every caller shares one
// in-flight refresh promise.

import { reportServerReached } from "@/lib/connectivity"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000"

export class ApiError extends Error {
  status: number
  serverMessage: string

  constructor(status: number, serverMessage: string) {
    super(serverMessage)
    this.name = "ApiError"
    this.status = status
    this.serverMessage = serverMessage
  }
}

// --- access token store -------------------------------------------------

let accessToken: string | null = null
const listeners = new Set<() => void>()

export function getAccessToken() {
  return accessToken
}

export function setAccessToken(token: string | null) {
  accessToken = token
  listeners.forEach((listener) => listener())
}

export function subscribeToAccessToken(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// --- serialized refresh -------------------------------------------------

let refreshInFlight: Promise<string | null> | null = null

/** Exchanges the refresh cookie for a new access token. Null if the session is gone. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    // A sign-in can land while this is still waiting (the free server takes
    // ~50s to wake). Its fresh token must not be wiped by this older answer.
    const tokenAtStart = accessToken
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          credentials: "include",
        })
        if (!res.ok) {
          if (accessToken !== tokenAtStart) return accessToken
          setAccessToken(null)
          return null
        }
        const body = (await res.json()) as { accessToken: string }
        setAccessToken(body.accessToken)
        return body.accessToken
      } catch {
        // Network failure: keep whatever token we had; the caller surfaces the error.
        return null
      } finally {
        refreshInFlight = null
      }
    })()
  }
  return refreshInFlight
}

// --- request -------------------------------------------------------------

type QueryValue = string | number | boolean | undefined | null

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE"
  body?: unknown
  query?: Record<string, QueryValue>
  /** Attach the owner access token (default true). */
  auth?: boolean
  /**
   * Use this bearer token instead of the owner's — the counter's staff
   * session. Staff sessions have no refresh: a 401 just ends the session.
   */
  token?: string | null
}

export function apiBaseUrl() {
  return API_BASE_URL
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const url = new URL(`${API_BASE_URL}${path}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url.toString()
}

async function send(path: string, options: ApiRequestOptions, token: string | null) {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers["Content-Type"] = "application/json"
  if (token) headers.Authorization = `Bearer ${token}`

  return fetch(buildUrl(path, options.query), {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    // Needed so login/refresh/logout can set and send the refresh cookie.
    credentials: "include",
  })
}

async function toApiError(res: Response) {
  let message = res.statusText || "Request failed"
  try {
    const body = (await res.json()) as { error?: { message?: string } }
    if (body?.error?.message) message = body.error.message
  } catch {
    // Non-JSON error body — keep the status text.
  }
  return new ApiError(res.status, message)
}

export async function api<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  // An explicit token (staff session) never touches the owner's refresh flow.
  const explicit = options.token !== undefined
  const useAuth = !explicit && options.auth !== false
  let token = explicit ? (options.token ?? null) : useAuth ? accessToken : null

  let res: Response
  try {
    res = await send(path, options, token)
  } catch {
    reportServerReached(false)
    throw new ApiError(0, "Network error")
  }
  reportServerReached(true)

  // One refresh-and-retry on an expired access token.
  if (res.status === 401 && useAuth) {
    token = await refreshAccessToken()
    if (!token) throw await toApiError(res)
    try {
      res = await send(path, options, token)
    } catch {
      reportServerReached(false)
      throw new ApiError(0, "Network error")
    }
  }

  if (!res.ok) throw await toApiError(res)
  if (res.status === 204) return undefined as T

  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}
