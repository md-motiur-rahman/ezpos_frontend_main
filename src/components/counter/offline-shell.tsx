"use client"

import { useEffect } from "react"

/**
 * Installs the counter's service worker (production only) so the till opens
 * even when the tablet reloads with no internet. In development any old worker
 * is removed instead, so it can never serve stale code while building.
 */
export function OfflineShell() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => void r.unregister()))
      return
    }
    void (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js")
        const ready = await navigator.serviceWorker.ready
        // Hand over what this page already loaded, plus the page itself.
        const urls = [
          location.pathname,
          ...performance
            .getEntriesByType("resource")
            .map((e) => e.name)
            .filter((u) => u.startsWith(location.origin)),
        ]
        ready.active?.postMessage({ type: "cache-urls", urls })
      } catch {
        // No offline shell — the till still works while the page stays open.
      }
    })()
  }, [])
  return null
}
