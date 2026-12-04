import { NextResponse } from "next/server"

export const dynamic = "force-static"

/** Member PWA manifest. The admin app has its own at /admin/manifest.webmanifest. */
export function GET() {
  return NextResponse.json({
    name: "Astalakshimi Matrimony",
    short_name: "Astalakshimi",
    description:
      "India's trusted matrimony for families across every community and mother tongue. Verified photos, screened profiles, and matches rooted in tradition.",
    id: "/",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#fdf8f0",
    theme_color: "#7c1535",
    lang: "en",
    categories: ["social", "lifestyle"],
    shortcuts: [
      {
        name: "Discover Matches",
        short_name: "Discover",
        url: "/dashboard",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "My Matches",
        short_name: "Matches",
        url: "/matches",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Interests",
        short_name: "Interests",
        url: "/interests",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Messages",
        short_name: "Inbox",
        url: "/inbox",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  })
}
