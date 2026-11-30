import type { Metadata } from "next"
import { AdminClientLayout } from "./admin-client-layout"

/**
 * Admin pages link the admin PWA manifest (overriding the member manifest from
 * the root layout) so staff install a separate "Astalakshimi Admin" app.
 */
export const metadata: Metadata = {
  title: "Astalakshimi Admin",
  manifest: "/admin/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Asta Admin",
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminClientLayout>{children}</AdminClientLayout>
}
