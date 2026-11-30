/* Astalakshimi service worker — shared by the member app (/) and the admin app (/admin).
 *
 * Safety rules:
 *  - Navigations are NETWORK-FIRST: the app is always fresh online; the cache
 *    is only a fallback (plus the /offline page) — never a stale-app trap.
 *  - Only hashed/static assets (_next/static, /icons) use cache-first.
 *  - /api/** (including the BFF /api/proxy/* auth traffic) is NEVER cached.
 *  - Bump VERSION to ship a new worker; old caches are purged on activate.
 */
const VERSION = "asta-v1"
const PAGE_CACHE = `${VERSION}-pages`
const STATIC_CACHE = `${VERSION}-static`
const OFFLINE_URL = "/offline"
const PRECACHE_URLS = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGE_CACHE)
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: "reload" })
            if (response.ok) await cache.put(url, response)
          } catch {
            /* precache is best-effort */
          }
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting()
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Auth + member data + admin APIs: always the network, never the cache.
  if (url.pathname.startsWith("/api/")) return

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          const cache = await caches.open(PAGE_CACHE)
          cache.put(request, response.clone())
          return response
        } catch {
          const cached = await caches.match(request)
          if (cached) return cached
          const offline = await caches.match(OFFLINE_URL)
          return offline || Response.error()
        }
      })(),
    )
    return
  }

  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/apple-touch-icon.png"
  if (isStaticAsset) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        try {
          const response = await fetch(request)
          if (response.ok) {
            const cache = await caches.open(STATIC_CACHE)
            cache.put(request, response.clone())
          }
          return response
        } catch {
          return Response.error()
        }
      })(),
    )
  }
})
