import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import CheckoutPage from "./page"

const createOrder = vi.fn()
const createPaidOrder = vi.fn()
const assign = vi.fn()
let search = "plan=silver"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}))

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    payments: { createOrder: (...args: unknown[]) => createOrder(...args) },
    contacts: { createPaidOrder: (...args: unknown[]) => createPaidOrder(...args) },
  },
}))

describe("checkout", () => {
  beforeEach(() => {
    createOrder.mockReset()
    createPaidOrder.mockReset()
    assign.mockReset()
    search = "plan=silver"
    sessionStorage.clear()
    vi.stubGlobal("location", { ...window.location, assign })
  })

  it("sends the member to the PhonePe redirect unchanged", async () => {
    search = "plan=gold"
    createOrder.mockResolvedValue({
      orderId: "pp_order_1",
      redirectUrl: "https://mercury-uat.phonepe.com/transact/token",
    })
    render(<CheckoutPage />)
    fireEvent.click(screen.getByRole("button", { name: "Pay ₹499" }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://mercury-uat.phonepe.com/transact/token"))
    expect(createOrder).toHaveBeenCalledWith("gold")
    expect(JSON.parse(sessionStorage.getItem("astalakshimi.phonepeCheckout") || "{}")).toEqual({
      orderId: "pp_order_1",
      targetProfileId: null,
    })
    expect(screen.getByText("Secure payments powered by PhonePe.")).toBeInTheDocument()
  })

  it("activates Silver free during the launch offer without leaving for PhonePe", async () => {
    createOrder.mockResolvedValue({ freeActivated: true, planSlug: "silver" })
    render(<CheckoutPage />)
    expect(screen.getByText("Free")).toBeInTheDocument()
    expect(screen.queryByText("Pay ₹299")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Activate free plan" }))
    await waitFor(() => expect(createOrder).toHaveBeenCalledWith("silver"))
    expect(assign).not.toHaveBeenCalled()
    expect(await screen.findByText("Plan activated")).toBeInTheDocument()
  })

  it("starts a contact unlock with the target profile", async () => {
    search = "plan=extra_contact&targetProfileId=target-1"
    createPaidOrder.mockResolvedValue({
      orderId: "pp_unlock_1",
      redirectUrl: "https://mercury-uat.phonepe.com/transact/unlock",
      targetProfileId: "target-1",
    })
    render(<CheckoutPage />)
    fireEvent.click(screen.getByRole("button", { name: "Pay ₹29" }))
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith("https://mercury-uat.phonepe.com/transact/unlock"),
    )
    expect(createPaidOrder).toHaveBeenCalledWith("target-1")
    expect(createOrder).not.toHaveBeenCalled()
  })

  it("activates a free plan without leaving for PhonePe", async () => {
    search = "plan=free"
    createOrder.mockResolvedValue({ freeActivated: true, planSlug: "free" })
    render(<CheckoutPage />)
    fireEvent.click(screen.getByRole("button", { name: "Activate free plan" }))
    await waitFor(() => expect(createOrder).toHaveBeenCalledWith("free"))
    expect(assign).not.toHaveBeenCalled()
    expect(await screen.findByText("Plan activated")).toBeInTheDocument()
  })
})
