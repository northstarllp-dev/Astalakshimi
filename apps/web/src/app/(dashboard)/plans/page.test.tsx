import React from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import PlansPage from "./page"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("@/hooks/queries", () => ({
  useProfileQuery: () => ({ data: null }),
  useSubscriptionQuery: () => ({ data: { planSlug: "gold" } }),
  useInvoicesQuery: () => ({ data: [] }),
  useContactUsageQuery: () => ({ data: null }),
  useInterestUsageQuery: () => ({ data: null }),
}))

vi.mock("@/components/dashboard/current-plan-status-card", () => ({
  CurrentPlanStatusCard: () => <div data-testid="current-plan-status" />,
}))

describe("PlansPage", () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it("does not offer lower plans as active choices while on Gold", () => {
    render(<PlansPage />)

    expect(screen.getByRole("button", { name: "Current plan" })).toBeDisabled()
    expect(screen.queryByText("Start free")).not.toBeInTheDocument()
    expect(screen.queryByText("Switch to Silver")).not.toBeInTheDocument()

    const included = screen.getAllByRole("button", { name: "Included in your plan" })
    expect(included).toHaveLength(2)
    for (const button of included) {
      expect(button).toBeDisabled()
    }

    expect(screen.getByRole("button", { name: "Upgrade to Platinum" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Upgrade to Diamond" })).toBeEnabled()
  })

  it("shows Silver as free during the launch offer instead of ₹299", () => {
    render(<PlansPage />)

    expect(screen.getAllByText("Free").length).toBeGreaterThan(0)
    expect(screen.getByText("/ till 11 Feb 2027")).toBeInTheDocument()
    expect(screen.queryByText("₹299")).not.toBeInTheDocument()
  })

  it("shows upgrade confirmation banner when returning after a successful plan switch", () => {
    sessionStorage.setItem(
      "astalakshimi.planUpgraded",
      JSON.stringify({ planName: "Gold", planSlug: "gold" }),
    )

    render(<PlansPage />)

    expect(screen.getByText("Plan upgraded successfully!")).toBeInTheDocument()
    expect(
      screen.getByText(/Your plan has been successfully upgraded to Gold/i),
    ).toBeInTheDocument()
    expect(sessionStorage.getItem("astalakshimi.planUpgraded")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: /dismiss upgrade confirmation/i }))
    expect(screen.queryByText("Plan upgraded successfully!")).not.toBeInTheDocument()
  })
})

