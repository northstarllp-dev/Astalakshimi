import React from "react"
import { render, screen } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { LegalContactSection, CONTACT_INFO } from "./legal-contact-section"

describe("LegalContactSection", () => {
  it("renders phone, whatsapp, and email actions with correct URLs", () => {
    render(
      <LegalContactSection
        title="Need Help?"
        description="Reach out to our support team."
        subject="Test Policy Inquiry"
      />
    )

    expect(screen.getByText("Need Help?")).toBeInTheDocument()
    expect(screen.getByText("Reach out to our support team.")).toBeInTheDocument()

    // Call now button
    const callButton = screen.getByRole("link", { name: /call now/i })
    expect(callButton).toHaveAttribute("href", `tel:${CONTACT_INFO.rawPhone}`)

    // WhatsApp button
    const whatsappButton = screen.getByRole("link", { name: /chat on whatsapp/i })
    expect(whatsappButton).toHaveAttribute(
      "href",
      expect.stringContaining(`wa.me/${CONTACT_INFO.whatsappNumber}`)
    )
    expect(whatsappButton).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent("Test Policy Inquiry"))
    )

    // Send email button
    const emailButton = screen.getByRole("link", { name: /send email/i })
    expect(emailButton).toHaveAttribute(
      "href",
      `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent("Test Policy Inquiry")}`
    )
  })
})

