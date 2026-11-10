import { describe, it, expect } from "vitest"
import {
  formatPhone,
  getPhoneCallUrl,
  getWhatsAppDigits,
  getWhatsAppUrl,
} from "./contact-actions"

describe("contact-actions utilities", () => {
  describe("formatPhone", () => {
    it("formats 10-digit Indian numbers with country code and spacing", () => {
      expect(formatPhone("9876543210")).toBe("+91 98765 43210")
    })

    it("formats 12-digit Indian numbers starting with 91", () => {
      expect(formatPhone("919876543210")).toBe("+91 98765 43210")
    })

    it("preserves formatted numbers that already start with +", () => {
      expect(formatPhone("+91 98765 43210")).toBe("+91 98765 43210")
      expect(formatPhone("+14155552671")).toBe("+14155552671")
    })

    it("adds + to international numbers if missing", () => {
      expect(formatPhone("447911123456")).toBe("+447911123456")
    })
  })

  describe("getPhoneCallUrl", () => {
    it("returns tel: with clean digits", () => {
      expect(getPhoneCallUrl("9876543210")).toBe("tel:9876543210")
      expect(getPhoneCallUrl("+91 98765 43210")).toBe("tel:919876543210")
    })
  })

  describe("getWhatsAppDigits", () => {
    it("adds country code 91 for 10-digit Indian numbers", () => {
      expect(getWhatsAppDigits("9876543210")).toBe("919876543210")
    })

    it("strips leading 0 and prefixes 91 for 11-digit numbers", () => {
      expect(getWhatsAppDigits("09876543210")).toBe("919876543210")
    })

    it("preserves existing country code if 12 digits starting with 91", () => {
      expect(getWhatsAppDigits("919876543210")).toBe("919876543210")
      expect(getWhatsAppDigits("+91 98765 43210")).toBe("919876543210")
    })
  })

  describe("getWhatsAppUrl", () => {
    it("builds a wa.me URL for 10-digit Indian phone", () => {
      expect(getWhatsAppUrl("9876543210")).toBe("https://wa.me/919876543210")
    })

    it("builds a wa.me URL with optional message", () => {
      expect(getWhatsAppUrl("9876543210", "Hello from Astalakshimi")).toBe(
        "https://wa.me/919876543210?text=Hello%20from%20Astalakshimi"
      )
    })
  })
})

