// EzPOS counter service worker: keeps a copy of the till's pages and code on
// the tablet so the counter still opens when the internet is down. It never
// touches API calls (those go to the API's own host and are handled by the
// app's offline queue) — only this site's own pages and files.

const CACHE = "ezpos-counter-v1"

self.addEventListener("install", () => self.skipWaiting())

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
      await self.clients.claim()
    })()
  )
})

// The page sends the files it already loaded (before this worker was in
// control) so the very first visit is enough to work offline afterwards.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "cache-urls") return
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      for (const url of event.data.urls) {
        try {
          if (!(await cache.match(url))) await cache.add(url)
        } catch {
          // One file failing to cache shouldn't stop the rest.
        }
      }
    })()
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Hashed build files never change: serve from the copy, fetch once.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request))
    return
  }
  // Pages and page data: always try the network, fall back to the last copy.
  event.respondWith(networkFirst(request))
})

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) (await caches.open(CACHE)).put(request, response.clone())
  return response
}

async function networkFirst(request) {
  try {
    const response = await fetch(request)
    if (response.ok) (await caches.open(CACHE)).put(request, response.clone())
    return response
  } catch (error) {
    const cached = await caches.match(request, { ignoreVary: true })
    if (cached) return cached
    // A page never opened before: the till is the one that matters.
    if (request.mode === "navigate") {
      const till = await caches.match("/counter/till", { ignoreVary: true })
      if (till) return till
    }
    throw error
  }
}
