"use client"

import * as React from "react"

/**
 * Form dropdowns in this app always open below their trigger (never flip over
 * the form) and cap their list to the space left under it. On mobile, when a
 * searchable dropdown opens it often triggers the virtual keyboard (shrinking
 * `visualViewport.height` without shrinking `window.innerHeight` on iOS).
 *
 * This hook measures against `visualViewport` and nudges the page so the
 * dropdown sits comfortably in the visible area above the keyboard.
 */
export function useBelowViewportScroll(minPanelHeight = 190) {
  const contentRef = React.useRef<HTMLDivElement | null>(null)

  const nudgeIntoView = React.useCallback(() => {
    const el = contentRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vvHeight = window.visualViewport?.height ?? window.innerHeight
    const vvTop = window.visualViewport?.offsetTop ?? 0
    const isMobile = window.innerWidth < 768

    // On mobile, bring the dropdown close to the top (below the ~64px header)
    // so there is maximum room below it for the search results + keyboard.
    const header = document.querySelector("header")
    const headerBottom = header ? Math.min(header.getBoundingClientRect().bottom, 120) : 64
    const topFloor = Math.max(vvTop + 12, headerBottom + 10)

    if (isMobile) {
      const hasSearch = Boolean(el.querySelector('[cmdk-input], input'))
      if (hasSearch) {
        const delta = rect.top - topFloor
        if (Math.abs(delta) > 14) {
          window.scrollBy({ top: delta, left: 0, behavior: "smooth" })
        }
        return
      }
    }

    const visibleBottom = vvTop + vvHeight - 12
    const deficit = rect.top + minPanelHeight - visibleBottom
    if (deficit > 0) {
      const maxUpwardShift = Math.max(0, rect.top - topFloor)
      const scrollAmount = Math.min(deficit + 8, maxUpwardShift + deficit)
      if (scrollAmount > 0) {
        window.scrollBy({ top: scrollAmount, left: 0, behavior: "smooth" })
      }
    }
  }, [minPanelHeight])

  const handleOpenChange = React.useCallback(
    (open: boolean, afterToggle?: () => void) => {
      afterToggle?.()
      if (!open) return
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          nudgeIntoView()
        })
      })
    },
    [nudgeIntoView],
  )

  return { contentRef, handleOpenChange }
}
