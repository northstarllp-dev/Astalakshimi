"use client"

import * as React from "react"
import { WifiOff, Wifi } from "lucide-react"

/**
 * Non-blocking offline/reconnected status bar for the PWA.
 */
export function NetworkStatusBanner() {
  const [offline, setOffline] = React.useState(false)
  const [reconnected, setReconnected] = React.useState(false)

  React.useEffect(() => {
    if (typeof window === "undefined") return
    setOffline(!window.navigator.onLine)

    let timer: number | null = null

    const onOffline = () => {
      if (timer) window.clearTimeout(timer)
      setReconnected(false)
      setOffline(true)
    }

    const onOnline = () => {
      setOffline(false)
      setReconnected(true)
      timer = window.setTimeout(() => setReconnected(false), 3000)
    }

    window.addEventListener("offline", onOffline)
    window.addEventListener("online", onOnline)
    return () => {
      if (timer) window.clearTimeout(timer)
      window.removeEventListener("offline", onOffline)
      window.removeEventListener("online", onOnline)
    }
  }, [])

  if (!offline && !reconnected) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        offline
          ? "sticky top-0 z-[60] flex items-center justify-center gap-2 bg-amber-950 px-3 py-1.5 text-xs font-medium text-amber-50 safe-top"
          : "sticky top-0 z-[60] flex items-center justify-center gap-2 bg-emerald-800 px-3 py-1.5 text-xs font-medium text-white safe-top"
      }
    >
      {offline ? (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You&apos;re offline — cached pages remain available.</span>
        </>
      ) : (
        <>
          <Wifi className="h-3.5 w-3.5 shrink-0" />
          <span>Back online</span>
        </>
      )}
    </div>
  )
}
