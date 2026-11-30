"use client"

import { useEffect } from "react"

/**
 * Registers the root service worker in production builds only (dev reloads
 * would fight HMR). When a new worker finishes installing while a controller
 * exists, activate it immediately and reload once so deploys go live.
 */
export function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return
    if (!("serviceWorker" in navigator)) return

    let refreshing = false
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return
      refreshing = true
      window.location.reload()
    })

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" })
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing
          if (!installing) return
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              installing.postMessage({ type: "SKIP_WAITING" })
            }
          })
        })
      } catch {
        // PWA support is best-effort; never block the app on it.
      }
    }

    void register()
  }, [])

  return null
}
