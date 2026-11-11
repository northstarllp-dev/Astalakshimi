import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { queryKeys } from "@/hooks/queries"
import CheckoutReturnPage from "./page"

const verifyOrder = vi.fn()
const verifyPaidUnlock = vi.fn()
const replace = vi.fn()
const invalidateQueries = vi.fn()
let search = "orderId=pp_order_1"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(search),
}))

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries }),
}))

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    payments: { verifyOrder: (...args: unknown[]) => verifyOrder(...args) },
    contacts: { verifyPaidUnlock: (...args: unknown[]) => verifyPaidUnlock(...args) },
  },
}))

describe("checkout return", () => {
  beforeEach(() => {
    verifyOrder.mockReset()
    verifyPaidUnlock.mockReset()
    replace.mockReset()
    invalidateQueries.mockReset()
    search = "orderId=pp_order_1"
    sessionStorage.clear()
  })

  it("routes onward after verify succeeds", async () => {
    verifyOrder.mockResolvedValue({ success: true, status: "COMPLETED" })
    render(<CheckoutReturnPage />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plans"))
    expect(verifyOrder).toHaveBeenCalledWith({ orderId: "pp_order_1" })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.subscription })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.invoices })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.paid })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.contactUsage })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.interestUsage })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.unlockedContacts })
    expect(sessionStorage.getItem("astalakshimi.phonepeCheckout")).toBeNull()
    expect(screen.queryByText("Payment failed")).not.toBeInTheDocument()
  })

  it("saves the upgraded plan notice so the plans page confirms the upgrade", async () => {
    verifyOrder.mockResolvedValue({
      success: true,
      planName: "Gold",
      planSlug: "gold",
      status: "COMPLETED",
    })
    render(<CheckoutReturnPage />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plans"))
    expect(JSON.parse(sessionStorage.getItem("astalakshimi.planUpgraded") || "{}")).toEqual({
      planName: "Gold",
      planSlug: "gold",
    })
  })
  it("uses the stored order when the return query has no order id", async () => {
    search = ""
    sessionStorage.setItem(
      "astalakshimi.phonepeCheckout",
      JSON.stringify({ orderId: "pp_stored", targetProfileId: null }),
    )
    verifyOrder.mockResolvedValue({ success: true, status: "COMPLETED" })
    render(<CheckoutReturnPage />)
    await waitFor(() => expect(verifyOrder).toHaveBeenCalledWith({ orderId: "pp_stored" }))
    expect(replace).toHaveBeenCalledWith("/plans")
  })

  it("says the payment was not found when no order id is available", async () => {
    search = ""
    render(<CheckoutReturnPage />)
    expect(await screen.findByText("Payment not found")).toBeInTheDocument()
    expect(verifyOrder).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it("shows pending instead of failure while the order is still pending", async () => {
    verifyOrder.mockResolvedValue({ success: false, status: "PENDING" })
    render(<CheckoutReturnPage />)
    expect(await screen.findByText("Payment pending")).toBeInTheDocument()
    expect(screen.queryByText("Payment failed")).not.toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it("shows failure and does not route onward", async () => {
    verifyOrder.mockResolvedValue({ success: false, status: "FAILED" })
    render(<CheckoutReturnPage />)
    expect(await screen.findByText("Payment failed")).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it("verifies a contact unlock with the target profile", async () => {
    search = "orderId=pp_order_1&targetProfileId=target-1"
    verifyPaidUnlock.mockResolvedValue({ success: true })
    render(<CheckoutReturnPage />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/profiles/target-1"))
    expect(verifyPaidUnlock).toHaveBeenCalledWith({
      orderId: "pp_order_1",
      targetProfileId: "target-1",
    })
  })

  it("does not claim failure when the gateway cannot be reached", async () => {
    verifyOrder.mockRejectedValue(new Error("Unable to verify payment status"))
    render(<CheckoutReturnPage />)
    expect(await screen.findByText("We couldn't confirm yet")).toBeInTheDocument()
    expect(screen.queryByText("Payment failed")).not.toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it("retries verification from the failed screen", async () => {
    verifyOrder.mockResolvedValueOnce({ success: false, status: "FAILED" })
    render(<CheckoutReturnPage />)
    expect(await screen.findByText("Payment failed")).toBeInTheDocument()

    verifyOrder.mockResolvedValueOnce({ success: true, status: "COMPLETED" })
    fireEvent.click(screen.getByRole("button", { name: "Re-check payment status" }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plans"))
  })

  it("retries verification from the pending screen", async () => {
    verifyOrder.mockResolvedValueOnce({ success: false, status: "PENDING" })
    render(<CheckoutReturnPage />)
    expect(await screen.findByText("Payment pending")).toBeInTheDocument()

    verifyOrder.mockResolvedValueOnce({ success: true, status: "COMPLETED" })
    fireEvent.click(screen.getByRole("button", { name: "Check again" }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/plans"))
  })
})
