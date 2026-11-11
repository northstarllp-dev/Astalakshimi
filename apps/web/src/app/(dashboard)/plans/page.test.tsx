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

