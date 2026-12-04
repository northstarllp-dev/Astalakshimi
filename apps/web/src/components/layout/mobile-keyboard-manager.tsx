"use client"

import * as React from "react"

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
])

function isTextEditableElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  if (el.tagName === "TEXTAREA") return true
  if (el.tagName === "INPUT") {
    const type = (el as HTMLInputElement).type?.toLowerCase() || "text"
    return !NON_TEXT_INPUT_TYPES.has(type)
  }
  return false
}

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.innerWidth < 768 ||
    window.matchMedia?.("(pointer: coarse)")?.matches === true
  )
}

function getStickyHeaderHeight(): number {
  const header = document.querySelector("header")
  if (!header) return 64
  const rect = header.getBoundingClientRect()
  // Only count headers pinned near the top of the viewport.
  if (rect.top <= 40 && rect.height > 0 && rect.height < 140) {
    return rect.bottom
  }
  return 64
}

function findScrollableAncestor(el: HTMLElement): HTMLElement | null {
  let parent = el.parentElement
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent)
    const overflowY = style.overflowY
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      parent.scrollHeight > parent.clientHeight + 4
    ) {
      return parent
    }
    parent = parent.parentElement
  }
  return null
}

/**
 * Coordinates mobile virtual-keyboard UX across the app:
 * 1. Tracks `visualViewport` height so `html[data-keyboard-open="true"]` hides
 *    fixed bottom navigation / sticky action bars while typing.
 * 2. Exposes `--vvh` and `--vv-popover-max-h` CSS variables so popovers and
 *    dialogs size themselves to the area above the keyboard.
 * 3. Smoothly scrolls the focused text input (or open popover search box) near
 *    the top of the visible viewport so it stays clearly visible above the
 *    keyboard on iOS & Android.
 */
export function MobileKeyboardManager() {
  React.useEffect(() => {
    if (typeof window === "undefined") return

    const root = document.documentElement
    let maxHeight = window.innerHeight
    let alignTimers: number[] = []
    let blurTimer: number | null = null

    const clearAlignTimers = () => {
      for (const id of alignTimers) window.clearTimeout(id)
      alignTimers = []
    }

    const updateViewportVars = () => {
      const vv = window.visualViewport
      const vvHeight = vv ? vv.height : window.innerHeight
      const vvTop = vv ? vv.offsetTop : 0
      const mobile = isMobileViewport()

      if (!isTextEditableElement(document.activeElement)) {
        maxHeight = Math.max(maxHeight, window.innerHeight, vvHeight)
      }

      const activeIsText = isTextEditableElement(document.activeElement)
      const heightShrunk =
        vvHeight < window.innerHeight * 0.82 || maxHeight - vvHeight > 120
      const keyboardOpen = mobile && (heightShrunk || activeIsText)
      const kbHeight = Math.max(0, Math.round(maxHeight - vvHeight))

      root.style.setProperty("--vvh", `${Math.round(vvHeight)}px`)
      root.style.setProperty("--vv-top", `${Math.round(vvTop)}px`)
      root.style.setProperty("--vv-kb", `${kbHeight}px`)
      // Leave room for sticky header (~68px) + search input (~44px) + padding
      const popoverMax = Math.max(110, Math.min(240, Math.floor(vvHeight - 165)))
      root.style.setProperty("--vv-popover-max-h", `${popoverMax}px`)

      if (keyboardOpen) {
        root.setAttribute("data-keyboard-open", "true")
      } else {
        root.removeAttribute("data-keyboard-open")
      }
    }

    const alignFocusedElementToTop = () => {
      if (!isMobileViewport()) return
      const active = document.activeElement
      if (!isTextEditableElement(active)) return

      const vv = window.visualViewport
      const vvTop = vv ? vv.offsetTop : 0
      const headerBottom = getStickyHeaderHeight()
      // Target top position inside the visual viewport: just below the sticky header.
      const desiredTop = Math.max(vvTop + 16, headerBottom + 14)

      // If typing inside a Popover's CommandInput, align the popover wrapper near the top
      // so both the search box and dropdown results sit cleanly above the keyboard.
      const popover = active.closest('[data-slot="popover-content"]') as HTMLElement | null
      // Otherwise prefer aligning the compact field group (label + input + error) if small.
      const fieldWrapper = !popover
        ? (active.closest(".space-y-2, .space-y-1\\.5, .space-y-1") as HTMLElement | null)
        : null
      const useWrapper =
        fieldWrapper && fieldWrapper.getBoundingClientRect().height < 180
          ? fieldWrapper
          : null
      const targetEl: HTMLElement = popover ?? useWrapper ?? active

      // If inside a scrollable dialog/container (not the main page), scroll that container.
      const scrollableAncestor = findScrollableAncestor(targetEl)
      if (scrollableAncestor && !popover) {
        const containerRect = scrollableAncestor.getBoundingClientRect()
        const elRect = targetEl.getBoundingClientRect()
        const offsetInContainer = elRect.top - containerRect.top
        if (offsetInContainer > 80 || offsetInContainer < 12) {
          scrollableAncestor.scrollBy({
            top: offsetInContainer - 24,
            behavior: "smooth",
          })
        }
        return
      }

      const rect = targetEl.getBoundingClientRect()
      // If the element is below the upper comfort zone or clipped by the header, scroll it to the top.
      const delta = rect.top - desiredTop
      if (Math.abs(delta) > 14) {
        window.scrollBy({
          top: delta,
          left: 0,
          behavior: "smooth",
        })
      }
    }

    const scheduleAlign = () => {
      clearAlignTimers()
      alignTimers.push(
        window.setTimeout(() => {
          updateViewportVars()
          alignFocusedElementToTop()
        }, 60),
        window.setTimeout(() => {
          updateViewportVars()
          alignFocusedElementToTop()
        }, 220),
        window.setTimeout(() => {
          updateViewportVars()
          alignFocusedElementToTop()
        }, 420),
      )
    }

    const handleFocusIn = (e: FocusEvent) => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer)
        blurTimer = null
      }
      const target = e.target as Element | null
      if (!isTextEditableElement(target)) return
      updateViewportVars()
      scheduleAlign()
    }

    const handleFocusOut = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer)
      blurTimer = window.setTimeout(() => {
        if (!isTextEditableElement(document.activeElement)) {
          clearAlignTimers()
          updateViewportVars()
        }
      }, 120)
    }

    const handleViewportChange = () => {
      updateViewportVars()
      if (isTextEditableElement(document.activeElement)) {
        alignFocusedElementToTop()
      }
    }

    updateViewportVars()
    document.addEventListener("focusin", handleFocusIn, { passive: true })
    document.addEventListener("focusout", handleFocusOut, { passive: true })
    window.visualViewport?.addEventListener("resize", handleViewportChange, { passive: true })
    window.visualViewport?.addEventListener("scroll", updateViewportVars, { passive: true })
    window.addEventListener("resize", updateViewportVars, { passive: true })

    return () => {
      clearAlignTimers()
      if (blurTimer !== null) window.clearTimeout(blurTimer)
      document.removeEventListener("focusin", handleFocusIn)
      document.removeEventListener("focusout", handleFocusOut)
      window.visualViewport?.removeEventListener("resize", handleViewportChange)
      window.visualViewport?.removeEventListener("scroll", updateViewportVars)
      window.removeEventListener("resize", updateViewportVars)
      root.removeAttribute("data-keyboard-open")
    }
  }, [])

  return null
}
