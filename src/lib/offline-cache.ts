"use client"

import { isApiError } from "@/lib/api/errors"

// Last good copy of read-only data the till needs to keep selling offline
// (menu, categories, shop details). Fetched normally when online — and saved
// — then served from this tablet's storage when the server can't be reached.

const PREFIX = "ezpos.offline.cache."

export async function withOfflineCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const fresh = await fetcher()
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(fresh))
    } catch {
      // Storage full or blocked: still fine online.
    }
    return fresh
  } catch (err) {
    if (isApiError(err, 0)) {
      try {
        const saved = localStorage.getItem(PREFIX + key)
        if (saved) return JSON.parse(saved) as T
      } catch {
        // Fall through to the original error.
      }
    }
    throw err
  }
}
