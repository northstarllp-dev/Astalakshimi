import { NextResponse } from "next/server"

export const dynamic = "force-static"

/** Admin/staff PWA manifest. Reachable logged-out — middleware bypasses /admin/*. */
export function GET() {
  return NextResponse.json({
    name: "Astalakshimi Admin",
    short_name: "Asta Admin",
    description: "Staff console for profile review and verification.",
    id: "/admin",
    start_url: "/admin",
    scope: "/admin",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#fdf8f0",
    theme_color: "#7c1535",
    lang: "en",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  })
}
