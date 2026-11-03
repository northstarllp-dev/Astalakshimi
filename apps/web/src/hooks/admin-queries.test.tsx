import { describe, it, expect, vi, beforeEach } from "vitest"
import React from "react"
import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  useAdminProfilesQuery,
  useAdminProfileQuery,
  usePendingVerificationsQuery,
} from "./admin-queries"

const getProfile = vi.fn()
const getAllProfiles = vi.fn()
const getPendingVerifications = vi.fn()

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    auth: { adminLogin: vi.fn() },
    admin: {
      getStats: vi.fn(),
      getProfile: (...args: unknown[]) => getProfile(...args),
      getAllProfiles: (...args: unknown[]) => getAllProfiles(...args),
      getPendingVerifications: (...args: unknown[]) => getPendingVerifications(...args),
      updateVerificationStatus: vi.fn(),
      deleteProfile: vi.fn(),
      createProfile: vi.fn(),
      uploadPhoto: vi.fn(),
      attachPhotos: vi.fn(),
    },
  },
}))

// The sessionStorage demo store is only a fallback; stub it out so these
// tests exercise the real API mapping, never the mock data.
vi.mock("@/lib/admin-store", () => ({
  getAdminProfile: vi.fn(() => null),
  getPendingVerifications: vi.fn(() => []),
  loadAdminProfiles: vi.fn(() => []),
  loadAdminSession: vi.fn(() => null),
  getAdminStats: vi.fn(() => ({})),
  loadAdminAudit: vi.fn(() => []),
  loadAdminReports: vi.fn(() => []),
  adminLogin: vi.fn(() => null),
  approveProfile: vi.fn(),
  rejectProfile: vi.fn(),
  suspendProfile: vi.fn(),
  updateAdminProfile: vi.fn(),
  actionReport: vi.fn(),
  saveAdminSession: vi.fn(),
  clearAdminSession: vi.fn(),
  isSlaBreached: vi.fn(() => false),
}))

const SIGNED_MEDIA_PHOTO =
  "https://ashtalakshimi-media.s3.ap-south-1.amazonaws.com/profiles/u1/photos/a.jpg?X-Amz-Signature=media-1"
const SIGNED_VAULT_SELFIE =
  "https://ashtalakshimi-verification.s3.ap-south-1.amazonaws.com/verifications/u1/selfie-1.jpg?X-Amz-Signature=vault-1"
const SIGNED_VAULT_GOVT_ID =
  "https://ashtalakshimi-verification.s3.ap-south-1.amazonaws.com/verifications/u1/govt-id-1.pdf?X-Amz-Signature=vault-2"
const SIGNED_MEDIA_HOROSCOPE =
  "https://ashtalakshimi-media.s3.ap-south-1.amazonaws.com/profiles/u1/horoscopes/h-1.pdf?X-Amz-Signature=media-2"

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe("admin photo & document mapping", () => {
  beforeEach(() => {
    getProfile.mockReset()
    getAllProfiles.mockReset()
    getPendingVerifications.mockReset()
  })

  it("passes the backend's presigned photo and document URLs through unchanged", async () => {
    getProfile.mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "E2E Member",
      verificationStatus: "pending",
      submittedAt: new Date().toISOString(),
      selfieS3Key: SIGNED_VAULT_SELFIE,
      govtIdS3Key: SIGNED_VAULT_GOVT_ID,
      horoscopeS3Key: SIGNED_MEDIA_HOROSCOPE,
      photos: [
        { id: "ph-1", s3Key: SIGNED_MEDIA_PHOTO, isPrimary: true, status: "approved" },
      ],
    })

    const { result } = renderHook(
      () => useAdminProfileQuery("11111111-1111-4111-8111-111111111111"),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data?.photos).toHaveLength(1))
    expect(result.current.data?.photos[0].url).toBe(SIGNED_MEDIA_PHOTO)
    expect(result.current.data?.selfiePhoto).toBe(SIGNED_VAULT_SELFIE)
    expect(result.current.data?.govtIdPhoto).toBe(SIGNED_VAULT_GOVT_ID)
    expect(result.current.data?.horoscopeUrl).toBe(SIGNED_MEDIA_HOROSCOPE)
  })

  it("shows no verification document when the backend has none", async () => {
    getProfile.mockResolvedValue({
      id: "22222222-2222-4222-8222-222222222222",
      fullName: "No Docs Member",
      verificationStatus: "pending",
      submittedAt: new Date().toISOString(),
      photos: [],
    })

    const { result } = renderHook(
      () => useAdminProfileQuery("22222222-2222-4222-8222-222222222222"),
      { wrapper },
    )

    await waitFor(() => expect(result.current.data?.id).toBe("22222222-2222-4222-8222-222222222222"))
    expect(result.current.data?.selfiePhoto).toBeNull()
    expect(result.current.data?.govtIdPhoto).toBeNull()
    expect(result.current.data?.horoscopeUrl).toBeNull()
  })

  it("maps signed photo URLs on the profiles list", async () => {
    getAllProfiles.mockResolvedValue([
      {
        id: "33333333-3333-4333-8333-333333333333",
        fullName: "List Member",
        photos: [{ id: "ph-2", s3Key: SIGNED_MEDIA_PHOTO, isPrimary: true, status: "pending" }],
      },
    ])

    const { result } = renderHook(() => useAdminProfilesQuery(), { wrapper })

    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(result.current.data?.[0].photos[0].url).toBe(SIGNED_MEDIA_PHOTO)
  })

  it("uses the member's signed selfie as the review queue thumbnail", async () => {
    getPendingVerifications.mockResolvedValue([
      {
        id: "v-1",
        profileId: "44444444-4444-4444-8444-444444444444",
        fullName: "Queue Member",
        city: "Chennai",
        phone: "9876543210",
        method: "selfie",
        submittedAt: new Date().toISOString(),
        selfieS3Key: SIGNED_VAULT_SELFIE,
      },
    ])

    const { result } = renderHook(() => usePendingVerificationsQuery(), { wrapper })

    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(result.current.data?.[0].primaryPhoto).toBe(SIGNED_VAULT_SELFIE)
  })
})
