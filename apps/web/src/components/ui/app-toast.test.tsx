import React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { AppToaster, notifyConnectionSent, notifyMatchFound, showSuccessToast } from "./app-toast"

describe("AppToaster", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("shows connection sent, match found, and plan upgrade notifications", () => {
    render(<AppToaster />)

    act(() => {
      notifyConnectionSent()
      notifyMatchFound("Ananya")
      showSuccessToast({
        title: "Plan upgraded successfully!",
        description: "Your plan has been successfully upgraded to Gold.",
        variant: "plan",
      })
    })

    expect(screen.getByText("Connection request sent!")).toBeInTheDocument()
    expect(screen.getByText("Match found! You are now connected")).toBeInTheDocument()
    expect(screen.getByText(/You and Ananya are now a mutual match/i)).toBeInTheDocument()
    expect(screen.getByText("Plan upgraded successfully!")).toBeInTheDocument()
    expect(screen.getByText(/successfully upgraded to Gold/i)).toBeInTheDocument()
  })

  it("dismisses when closed or after timeout", () => {
    render(<AppToaster />)

    act(() => {
      notifyConnectionSent()
    })

    expect(screen.getByText("Connection request sent!")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /dismiss notification/i }))
    expect(screen.queryByText("Connection request sent!")).not.toBeInTheDocument()

    act(() => {
      notifyMatchFound()
    })
    expect(screen.getByText("Match found! You are now connected")).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5100)
    })
    expect(screen.queryByText("Match found! You are now connected")).not.toBeInTheDocument()
  })
})

