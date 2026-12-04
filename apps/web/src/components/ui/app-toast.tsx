"use client"

import * as React from "react"
import { CheckCircle2, Crown, Heart, HeartHandshake, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type SuccessToastVariant = "plan" | "match" | "connection" | "default"

export type SuccessToastPayload = {
  title: string
  description?: string
  variant?: SuccessToastVariant
  durationMs?: number
}

type ToastItem = SuccessToastPayload & {
  id: string
}

type Listener = (toast: ToastItem) => void

const listeners = new Set<Listener>()
let toastCounter = 0

export function showSuccessToast(payload: SuccessToastPayload) {
  if (typeof window === "undefined") return
  toastCounter += 1
  const item: ToastItem = {
    variant: "default",
    durationMs: 5000,
    ...payload,
    id: `toast-${Date.now()}-${toastCounter}`,
  }
  listeners.forEach((listener) => listener(item))
}

export function notifyConnectionSent() {
  showSuccessToast({
    title: "Connection request sent!",
    description: "Your interest has been sent successfully. We'll notify you when they respond.",
    variant: "connection",
  })
}

export function notifyMatchFound(profileName?: string) {
  showSuccessToast({
    title: "Match found! You are now connected",
    description: profileName
      ? `You and ${profileName} are now a mutual match. Contact details and chat are unlocked.`
      : "It's a mutual match. Contact details and chat are now unlocked.",
    variant: "match",
  })
}

const VARIANT_STYLES: Record<
  SuccessToastVariant,
  { container: string; iconWrap: string; Icon: React.ElementType }
> = {
  plan: {
    container: "border-emerald-300 bg-emerald-50/95 text-emerald-950 shadow-emerald-900/10",
    iconWrap: "bg-emerald-600 text-white",
    Icon: Crown,
  },
  match: {
    container: "border-secondary/60 bg-[#fff9f2]/95 text-foreground shadow-primary/15",
    iconWrap: "bg-primary text-white",
    Icon: HeartHandshake,
  },
  connection: {
    container: "border-emerald-300 bg-emerald-50/95 text-emerald-950 shadow-emerald-900/10",
    iconWrap: "bg-emerald-600 text-white",
    Icon: Heart,
  },
  default: {
    container: "border-emerald-300 bg-emerald-50/95 text-emerald-950 shadow-emerald-900/10",
    iconWrap: "bg-emerald-600 text-white",
    Icon: CheckCircle2,
  },
}

export function AppToaster() {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])
  const timersRef = React.useRef<Map<string, number>>(new Map())

  const dismiss = React.useCallback((id: string) => {
    const timerId = timersRef.current.get(id)
    if (timerId !== undefined) {
      window.clearTimeout(timerId)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  React.useEffect(() => {
    const handleToast: Listener = (toast) => {
      setToasts((prev) => [...prev.slice(-2), toast])
      const timerId = window.setTimeout(() => {
        dismiss(toast.id)
      }, toast.durationMs ?? 5000)
      timersRef.current.set(toast.id, timerId)
    }

    listeners.add(handleToast)
    const timers = timersRef.current
    return () => {
      listeners.delete(handleToast)
      timers.forEach((timerId) => window.clearTimeout(timerId))
      timers.clear()
    }
  }, [dismiss])

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[9998] flex flex-col items-center gap-2 px-3 sm:items-end sm:px-6"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant ?? "default"]
        const Icon = style.Icon
        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border p-3.5 shadow-lg backdrop-blur-md transition-all",
              style.container
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-xs",
                style.iconWrap
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-base font-bold leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed opacity-85">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
