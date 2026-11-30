"use client"

import { AdminGate } from "@/components/admin/admin-gate"
import { AdminShell } from "@/components/admin/admin-shell"
import { usePathname } from "next/navigation"

/** Client half of the admin layout — split out so layout.tsx can export PWA metadata. */
export function AdminClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLogin = pathname === "/admin/login"

  return (
    <AdminGate>
      {isLogin ? children : <AdminShell>{children}</AdminShell>}
    </AdminGate>
  )
}
