"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Download, Share, Smartphone, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { usePwaInstall } from "@/components/pwa/pwa-install-provider"

/**
 * Compact or labeled Install App button for headers & drawers.
 * Automatically hides when already running inside the installed PWA.
 */
export function PwaInstallButton({
  compact = false,
  className,
  variant = "outline",
}: {
  compact?: boolean
  className?: string
  variant?: "outline" | "soft" | "default" | "ghost"
}) {
  const { ready, isInstalled, platform, triggerInstall } = usePwaInstall()

  if (!ready || isInstalled) return null

  const Icon = platform === "ios" ? Share : Download
  const label = platform === "ios" ? "Add App" : "Install App"

  return (
    <Button
      type="button"
      variant={variant}
      size={compact ? "icon" : "sm"}
      onClick={() => void triggerInstall()}
      aria-label="Install Astalakshimi Matrimony app"
      className={cn(
        compact
          ? "tap-target rounded-full border-primary/25 text-primary hover:bg-primary/5"
          : "gap-1.5 rounded-full border-primary/30 text-primary hover:bg-primary/5",
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!compact && <span>{label}</span>}
    </Button>
  )
}

/**
 * High-attention install card for Landing, Home, and Profile pages.
 * Automatically hides once installed or dismissed (7-day cooldown).
 */
export function PwaInstallBanner({
  className,
  ignoreDismissed = false,
}: {
  className?: string
  ignoreDismissed?: boolean
}) {
  const { ready, isInstalled, isDismissed, platform, triggerInstall, dismissBanner } =
    usePwaInstall()

  if (!ready || isInstalled) return null
  if (!ignoreDismissed && isDismissed) return null

  return (
    <section
      aria-label="Install Astalakshimi Matrimony app"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-secondary/35 bg-gradient-to-r from-[#fff9f0] via-[#fdf3e3] to-[#fff9f0] p-4 shadow-sm sm:p-5",
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 pr-6 sm:pr-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-temple">
                <Sparkles className="h-2.5 w-2.5 text-secondary" />
                App Available
              </span>
            </div>
            <h2 className="mt-1 font-serif text-lg font-bold leading-snug text-foreground">
              Get the Astalakshimi Matrimony App
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {platform === "ios"
                ? "Add to your iPhone Home Screen for full-screen browsing and instant access."
                : platform === "windows"
                  ? "Install on Windows for one-click launch from your taskbar or Start menu."
                  : "Install on your phone for faster loading, full-screen experience, and quick match access."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => void triggerInstall()}
            className="h-10 flex-1 gap-1.5 rounded-xl px-4 shadow-sm sm:flex-initial"
          >
            {platform === "ios" ? (
              <Share className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {platform === "ios" ? "Add to Home Screen" : "Install App"}
          </Button>
          {!ignoreDismissed && (
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Dismiss install prompt"
              className="tap-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-black/5 hover:text-foreground sm:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {!ignoreDismissed && (
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss install prompt"
          className="absolute right-3 top-3 hidden h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground sm:inline-flex"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </section>
  )
}

/**
 * Floating mobile install bar shown when native install is ready (Android)
 * or on mobile landing/home if not yet installed. Hidden automatically when
 * the virtual keyboard is open via `.mobile-bottom-nav`.
 */
export function PwaFloatingInstallBar() {
  const pathname = usePathname()
  const { ready, isInstalled, isDismissed, canPromptNative, platform, triggerInstall, dismissBanner } =
    usePwaInstall()

  if (!ready || isInstalled || isDismissed) return null
  // Never interrupt admin, auth/registration, or individual profile action bar pages
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/profiles/")
  ) {
    return null
  }
  // Show floating bar on mobile when native install is ready OR on iOS/Android
  if (!canPromptNative && platform !== "ios" && platform !== "android") {
    return null
  }

  return (
    <div className="mobile-bottom-nav fixed inset-x-3 bottom-[4.5rem] z-40 md:hidden">
      <div className="mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-2xl border border-secondary/40 bg-[#fffbf4]/96 px-3.5 py-2.5 shadow-xl backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-foreground">
              Install Astalakshimi App
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {platform === "ios" ? "Add to Home Screen" : "Fast, full-screen app"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="sm"
            onClick={() => void triggerInstall()}
            className="h-8 rounded-lg px-3 text-xs"
          >
            Install
          </Button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Close install bar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
