"use client"

import { useSyncExternalStore } from "react"

// Is the EzPOS server reachable right now? Three signals feed one answer:
//   1. the browser's own online/offline events (Wi-Fi dropped),
//   2. every API call — a request that fails to reach the server at all marks
//      us offline, any response at all marks us online (client.ts reports it),
//   3. while offline, a light /health ping every few seconds to notice when
//      the server is back without waiting for someone to tap something.
// "Offline" means "can't reach the server", which is what the till cares about,
// not merely "no Wi-Fi".

export type Connectivity = "online" | "offline"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000"
const PING_EVERY_MS = 8_000
const PING_TIMEOUT_MS = 5_000

let status: Connectivity = "online"
const listeners = new Set<() => void>()
let pingTimer: ReturnType<typeof setInterval> | null = null
let started = false

function set(next: Connectivity) {
  if (next === status) return
  status = next
  if (next === "offline") startPinging()
  else stopPinging()
  listeners.forEach((listener) => listener())
}

/** Called by the API client after every request. */
export function reportServerReached(reached: boolean) {
  set(reached ? "online" : "offline")
}

/** Asks the server directly; resolves to whether it answered healthily. */
export async function pingServer(): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS)
  try {
    const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store", signal: controller.signal })
    set(res.ok ? "online" : "offline")
    return res.ok
  } catch {
    set("offline")
    return false
  } finally {
    clearTimeout(timer)
  }
}

function startPinging() {
  if (pingTimer || typeof window === "undefined") return
  pingTimer = setInterval(() => void pingServer(), PING_EVERY_MS)
}

function stopPinging() {
  if (pingTimer) clearInterval(pingTimer)
  pingTimer = null
}

function start() {
  if (started || typeof window === "undefined") return
  started = true
  if (navigator.onLine === false) set("offline")
  window.addEventListener("offline", () => set("offline"))
  window.addEventListener("online", () => void pingServer())
}

function subscribe(listener: () => void) {
  start()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getConnectivity() {
  return status
}

export function useConnectivity(): Connectivity {
  return useSyncExternalStore(subscribe, getConnectivity, () => "online")
}
