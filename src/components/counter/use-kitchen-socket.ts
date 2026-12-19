"use client"

import { useEffect, useRef, useState } from "react"

import { apiBaseUrl } from "@/lib/api/client"
import { mintKitchenTicket } from "@/lib/api/endpoints/counter"
import type { KdsOrder } from "@/lib/api/types"

export type SocketState = "connecting" | "live" | "offline"

interface KdsEvent {
  type: string
  order?: KdsOrder
  message?: string
}

/**
 * The kitchen's live feed. A browser WebSocket can't send headers, so each
 * connection first mints a 15-second single-use ticket and passes it as
 * `?ticket=`. Drops reconnect with backoff; `onReconnect` lets the board
 * re-fetch whatever it missed while the socket was down. A `kds.unauthorized`
 * event (session expired or permission removed) stops reconnecting.
 */
export function useKitchenSocket({
  shopId,
  run,
  onOrder,
  onReconnect,
  onUnauthorized,
}: {
  shopId: string
  run: <T>(call: (token: string, shopId: string) => Promise<T>) => Promise<T>
  onOrder: (order: KdsOrder) => void
  onReconnect: () => void
  onUnauthorized: (message: string) => void
}) {
  const [state, setState] = useState<SocketState>("connecting")
  // Latest callbacks without re-opening the socket when they change.
  const handlers = useRef({ run, onOrder, onReconnect, onUnauthorized })
  useEffect(() => {
    handlers.current = { run, onOrder, onReconnect, onUnauthorized }
  })

  useEffect(() => {
    let socket: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let attempt = 0
    let stopped = false
    let connectedBefore = false

    function retry() {
      if (stopped) return
      setState("offline")
      const delay = Math.min(30_000, 1_000 * 2 ** attempt)
      attempt += 1
      timer = setTimeout(connect, delay)
    }

    async function connect() {
      if (stopped) return
      setState("connecting")
      let ticket: string
      try {
        ticket = (await handlers.current.run((t, s) => mintKitchenTicket(t, s))).ticket
      } catch {
        retry()
        return
      }
      if (stopped) return
      const url = `${apiBaseUrl().replace(/^http/, "ws")}/api/shops/${shopId}/kds/socket?ticket=${encodeURIComponent(ticket)}`
      socket = new WebSocket(url)
      socket.onmessage = (message) => {
        let event: KdsEvent
        try {
          event = JSON.parse(String(message.data)) as KdsEvent
        } catch {
          return
        }
        if (event.type === "kds.connected") {
          attempt = 0
          setState("live")
          if (connectedBefore) handlers.current.onReconnect()
          connectedBefore = true
        } else if (event.type === "kds.unauthorized") {
          stopped = true
          handlers.current.onUnauthorized(event.message ?? "This screen was signed out.")
        } else if (event.type.startsWith("order.") && event.order) {
          handlers.current.onOrder(event.order)
        }
      }
      socket.onclose = () => {
        socket = null
        retry()
      }
    }

    void connect()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      if (socket) {
        socket.onclose = null
        socket.close()
      }
    }
  }, [shopId])

  return state
}
