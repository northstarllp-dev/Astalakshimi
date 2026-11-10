import React from "react"
import { render, screen } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { SiteFooter } from "./site-footer"

describe("SiteFooter", () => {
  it("renders Sri Astalakshmi branding and contact details", () => {
    render(<SiteFooter />)

    // Contact info
    expect(screen.getAllByText(/Sri Astalakshmi Groups/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText("+91 97892 54680")).toBeInTheDocument()
    expect(screen.getByText("sriashtalakshmimatrimony@gmail.com")).toBeInTheDocument()

    // Telephone link
    const phoneLink = screen.getByRole("link", { name: /\+91 97892 54680/i })
    expect(phoneLink).toHaveAttribute("href", "tel:+919789254680")

    // WhatsApp link
    const whatsappLink = screen.getByRole("link", { name: /WhatsApp/i })
    expect(whatsappLink).toHaveAttribute("href", expect.stringContaining("wa.me/919789254680"))

    // Email link
    const emailLink = screen.getByRole("link", { name: /sriashtalakshmimatrimony@gmail\.com/i })
    expect(emailLink).toHaveAttribute("href", "mailto:sriashtalakshmimatrimony@gmail.com")
  })

  it("renders links to Terms of Use, Privacy Policy, and Refund Policy", () => {
    render(<SiteFooter />)

    const termsLinks = screen.getAllByRole("link", { name: /terms of use/i })
    expect(termsLinks.length).toBeGreaterThanOrEqual(1)
    expect(termsLinks[0]).toHaveAttribute("href", "/terms")

    const privacyLinks = screen.getAllByRole("link", { name: /privacy policy/i })
    expect(privacyLinks.length).toBeGreaterThanOrEqual(1)
    expect(privacyLinks[0]).toHaveAttribute("href", "/privacy")

    const refundLinks = screen.getAllByRole("link", { name: /refund policy/i })
    expect(refundLinks.length).toBeGreaterThanOrEqual(1)
    expect(refundLinks[0]).toHaveAttribute("href", "/refund")
  })
})
