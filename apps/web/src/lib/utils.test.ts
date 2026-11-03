import { describe, it, expect } from "vitest"
import { getMediaUrl, resolveMediaPath } from "./utils"

describe("resolveMediaPath / getMediaUrl", () => {
  it("accepts string keys and photo objects", () => {
    expect(resolveMediaPath("profiles/u/a.jpg")).toBe("profiles/u/a.jpg")
    expect(resolveMediaPath({ s3Key: "profiles/u/b.jpg" })).toBe("profiles/u/b.jpg")
    expect(resolveMediaPath({ url: "https://cdn/x.jpg" })).toBe("https://cdn/x.jpg")
    expect(resolveMediaPath(null)).toBe("")
    expect(resolveMediaPath({} as any)).toBe("")
  })

  it("does not throw when getMediaUrl receives a photo object", () => {
    const url = getMediaUrl({ s3Key: "profiles/u/c.jpg" })
    expect(url).toContain("profiles")
    expect(url).toContain("c.jpg")
  })

  it("passes presigned S3 URLs through unchanged (admin photo display relies on this)", () => {
    const signed =
      "https://ashtalakshimi-media.s3.ap-south-1.amazonaws.com/profiles/u1/photos/a.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Signature=abc123"
    expect(getMediaUrl(signed)).toBe(signed)

    const vaultSigned =
      "https://ashtalakshimi-verification.s3.ap-south-1.amazonaws.com/verifications/u1/selfie-1.jpg?X-Amz-Signature=def456"
    expect(getMediaUrl(vaultSigned)).toBe(vaultSigned)
  })

  it("falls back to the placeholder for an empty/undefined media value", () => {
    expect(getMediaUrl(undefined)).toBe("/images/logo-lakshmi.png")
    expect(getMediaUrl(null)).toBe("/images/logo-lakshmi.png")
    expect(getMediaUrl("")).toBe("/images/logo-lakshmi.png")
  })
})
