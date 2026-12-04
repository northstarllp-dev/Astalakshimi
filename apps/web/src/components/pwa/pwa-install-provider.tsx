"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Monitor, PlusSquare, Share, Smartphone } from "lucide-react"

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export type PwaPlatform = "ios" | "android" | "windows" | "other"

const DISMISS_STORAGE_KEY = "astalakshimi.pwaInstallDismissedAt"
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

function detectPlatform(): PwaPlatform {
  if (typeof navigator === "undefined") return "other"
  const ua = navigator.userAgent || ""
  if (/iphone|ipad|ipod/i.test(ua)) return "ios"
  if (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return "ios"
  if (/android/i.test(ua)) return "android"
  if (/windows/i.test(ua)) return "windows"
  return "other"
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    window.matchMedia?.("(display-mode: window-controls-overlay)")?.matches === true ||
    ("standalone" in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  )
}

type PwaInstallContextValue = {
  /** True once client environment has been inspected. */
  ready: boolean
  /** True if already running inside an installed PWA window. */
  isInstalled: boolean
  /** True if browser natively supports one-tap install right now. */
  canPromptNative: boolean
  /** True if the user dismissed the install banner recently. */
  isDismissed: boolean
  platform: PwaPlatform
  /** Triggers native install prompt if available, otherwise opens platform guide. */
  triggerInstall: () => Promise<void>
  dismissBanner: () => void
  openGuide: () => void
}

const PwaInstallContext = React.createContext<PwaInstallContextValue>({
  ready: false,
  isInstalled: false,
  canPromptNative: false,
  isDismissed: false,
  platform: "other",
  triggerInstall: async () => {},
  dismissBanner: () => {},
  openGuide: () => {},
})

export function usePwaInstall() {
  return React.useContext(PwaInstallContext)
}

export function PwaInstallProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false)
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = React.useState(false)
  const [isDismissed, setIsDismissed] = React.useState(false)
  const [platform, setPlatform] = React.useState<PwaPlatform>("other")
  const [guideOpen, setGuideOpen] = React.useState(false)

  React.useEffect(() => {
    setPlatform(detectPlatform())
    setIsInstalled(detectStandalone())

    try {
      const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY)
      if (raw) {
        const ts = Number(raw)
        if (Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS) {
          setIsDismissed(true)
        } else {
          window.localStorage.removeItem(DISMISS_STORAGE_KEY)
        }
      }
    } catch {
      /* ignore storage errors */
    }

    setReady(true)

    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    const onAppInstalled = () => {
      setIsInstalled(true)
      setDeferredPrompt(null)
      setGuideOpen(false)
    }

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)")
    const onDisplayChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsInstalled(true)
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall)
    window.addEventListener("appinstalled", onAppInstalled)
    mediaQuery?.addEventListener?.("change", onDisplayChange)

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall)
      window.removeEventListener("appinstalled", onAppInstalled)
      mediaQuery?.removeEventListener?.("change", onDisplayChange)
    }
  }, [])

  const triggerInstall = React.useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt()
        const choice = await deferredPrompt.userChoice
        if (choice.outcome === "accepted") {
          setIsInstalled(true)
        }
      } finally {
        setDeferredPrompt(null)
      }
      return
    }
    setGuideOpen(true)
  }, [deferredPrompt])

  const dismissBanner = React.useCallback(() => {
    setIsDismissed(true)
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()))
    } catch {
      /* ignore storage errors */
    }
  }, [])

  const openGuide = React.useCallback(() => {
    setGuideOpen(true)
  }, [])

  const value = React.useMemo<PwaInstallContextValue>(
    () => ({
      ready,
      isInstalled,
      canPromptNative: Boolean(deferredPrompt),
      isDismissed,
      platform,
      triggerInstall,
      dismissBanner,
      openGuide,
    }),
    [
      ready,
      isInstalled,
      deferredPrompt,
      isDismissed,
      platform,
      triggerInstall,
      dismissBanner,
      openGuide,
    ],
  )

  return (
    <PwaInstallContext.Provider value={value}>
      {children}

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              Install Astalakshimi Matrimony
            </DialogTitle>
            <DialogDescription>
              Add the app to your device for faster access, full-screen browsing, and instant updates.
            </DialogDescription>
          </DialogHeader>

          {platform === "ios" ? (
            <ol className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  Tap the <Share className="mx-0.5 inline h-4 w-4 text-primary" />{" "}
                  <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Scroll down and tap{" "}
                  <PlusSquare className="mx-0.5 inline h-4 w-4 text-primary" />{" "}
                  <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>
          ) : platform === "android" ? (
            <ol className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  Tap the browser menu (<strong>⋮</strong>) at the top-right in Chrome.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Tap <Smartphone className="mx-0.5 inline h-4 w-4 text-primary" />{" "}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  Look for the <Monitor className="mx-0.5 inline h-4 w-4 text-primary" />{" "}
                  <strong>Install</strong> icon in the right side of your Chrome or Edge address bar.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Or open the browser menu (<strong>⋯</strong> / <strong>⋮</strong>) →{" "}
                  <strong>Apps</strong> → <strong>Install Astalakshimi Matrimony</strong>.
                </span>
              </li>
            </ol>
          )}

          <div className="flex justify-end">
            <Button type="button" onClick={() => setGuideOpen(false)}>
              Got it
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PwaInstallContext.Provider>
  )
}
