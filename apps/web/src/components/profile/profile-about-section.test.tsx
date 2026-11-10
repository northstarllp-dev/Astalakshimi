import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ProfileAboutSection } from "./profile-about-section"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}))

vi.mock("@/hooks/queries", () => ({
  useUnlockContactMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePayExtraContactUnlockMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe("ProfileAboutSection", () => {
  it("renders masked number when contact is locked", () => {
    render(
      <ProfileAboutSection
        profileId="p1"
        aboutText="Hello"
        gender="MALE"
        maritalStatus="NEVER_MARRIED"
        height="175 cm"
        weight="70 kg"
        religion="Hindu"
        community="Vellalar"
        motherTongue="Tamil"
        city="Chennai"
        state="Tamil Nadu"
        contactAccess={{
          canView: false,
          isUnlocked: false,
          isMutualBenefit: true,
          limit: 3,
          usedThisMonth: 0,
          remaining: 3,
          canUnlockWithQuota: true,
          canPayExtra: false,
          extraContactFeePaise: 2900,
          planSlug: "free",
        }}
      />
    )
    expect(screen.getByText("+91 ••••• •••••")).toBeInTheDocument()
  })

  it("renders revealed number and opens Call/WhatsApp options on click", async () => {
    const user = userEvent.setup()
    render(
      <ProfileAboutSection
        profileId="p1"
        aboutText="Hello"
        gender="MALE"
        maritalStatus="NEVER_MARRIED"
        height="175 cm"
        weight="70 kg"
        religion="Hindu"
        community="Vellalar"
        motherTongue="Tamil"
        city="Chennai"
        state="Tamil Nadu"
        contactPhone="9876543210"
        contactAccess={{
          canView: true,
          isUnlocked: true,
          isMutualBenefit: true,
          limit: 3,
          usedThisMonth: 1,
          remaining: 2,
          canUnlockWithQuota: false,
          canPayExtra: false,
          extraContactFeePaise: 2900,
          planSlug: "silver",
        }}
      />
    )

    const numberButton = screen.getByRole("button", { name: /contact number: \+91 98765 43210/i })
    expect(numberButton).toBeInTheDocument()

    await user.click(numberButton)

    const callOption = await screen.findByRole("menuitem", { name: /call now/i })
    expect(callOption).toHaveAttribute("href", "tel:9876543210")

    const waOption = await screen.findByRole("menuitem", { name: /chat on whatsapp/i })
    expect(waOption).toHaveAttribute("href", "https://wa.me/919876543210")
    expect(waOption).toHaveAttribute("target", "_blank")
  })
})

