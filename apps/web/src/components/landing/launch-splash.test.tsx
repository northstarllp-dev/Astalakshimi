import React from "react"
import { render, screen, act, fireEvent } from "@testing-library/react"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { LaunchSplash } from "./launch-splash"

vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof import("framer-motion")>("framer-motion")
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  }
})

describe("LaunchSplash", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    sessionStorage.clear()
  })

  it("renders launch celebration and Silver Plan free announcement on launch date", () => {
    vi.setSystemTime(new Date("2026-11-11T10:00:00+05:30"))

    render(<LaunchSplash />)

    expect(screen.getByText(/Launch Celebration/i)).toBeInTheDocument()
    expect(screen.getByText(/Silver Plan/i)).toBeInTheDocument()
    expect(screen.getByText(/3 months of premium matchmaking/i)).toBeInTheDocument()
    expect(sessionStorage.getItem("astalakshimi_launch_splash_2026-11-11")).toBe("1")
  })

  it("does not show again in the same session once seen", () => {
    vi.setSystemTime(new Date("2026-11-11T10:00:00+05:30"))
    sessionStorage.setItem("astalakshimi_launch_splash_2026-11-11", "1")

    const { container } = render(<LaunchSplash />)
    expect(container.firstChild).toBeNull()
  })

  it("does not show outside the launch date window", () => {
    vi.setSystemTime(new Date("2026-11-15T10:00:00+05:30"))

    const { container } = render(<LaunchSplash />)
    expect(container.firstChild).toBeNull()
  })

  it("enables skipping after 2 seconds and dismisses when clicked", () => {
    vi.setSystemTime(new Date("2026-11-11T10:00:00+05:30"))

    render(<LaunchSplash />)

    expect(screen.queryByText(/Tap anywhere to continue/i)).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(2100)
    })

    const skipButton = screen.getByRole("button", { name: /Tap anywhere to continue/i })
    expect(skipButton).toBeEnabled()

    fireEvent.click(skipButton)

    act(() => {
      vi.advanceTimersByTime(50)
    })
    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(document.body.style.overflow).not.toBe("hidden")
    expect(screen.queryByText(/Launch Celebration/i)).not.toBeInTheDocument()
  })
})
