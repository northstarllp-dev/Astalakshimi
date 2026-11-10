import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { RevealedContactAction } from "./revealed-contact-action"

describe("RevealedContactAction", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("renders the formatted number", () => {
    render(<RevealedContactAction phone="9876543210" />)
    expect(screen.getByText("+91 98765 43210")).toBeInTheDocument()
  })

  it("opens menu with Call and WhatsApp options when clicked", async () => {
    const user = userEvent.setup()
    render(<RevealedContactAction phone="9876543210" />)

    const trigger = screen.getByRole("button", { name: /contact number/i })
    await user.click(trigger)

    const callItem = await screen.findByRole("menuitem", { name: /call now/i })
    expect(callItem).toHaveAttribute("href", "tel:9876543210")

    const waItem = await screen.findByRole("menuitem", { name: /chat on whatsapp/i })
    expect(waItem).toHaveAttribute("href", "https://wa.me/919876543210")
    expect(waItem).toHaveAttribute("target", "_blank")
    expect(waItem).toHaveAttribute("rel", "noopener noreferrer")
  })

  it("copies number to clipboard when Copy number is clicked", async () => {
    const user = userEvent.setup()
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: writeTextMock,
      },
      configurable: true,
      writable: true,
    })

    render(<RevealedContactAction phone="9876543210" />)

    const trigger = screen.getByRole("button", { name: /contact number/i })
    await user.click(trigger)

    const copyBtn = await screen.findByRole("menuitem", { name: /copy number/i })
    await user.click(copyBtn)

    expect(writeTextMock).toHaveBeenCalledWith("9876543210")
    expect(await screen.findByText(/copied number!/i)).toBeInTheDocument()
  })
})
