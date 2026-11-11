"use client"

import dynamic from "next/dynamic"

const LaunchSplash = dynamic(
  () =>
    import("@/components/landing/launch-splash").then(
      (mod) => mod.LaunchSplash
    ),
  { ssr: false }
)

export function LaunchSplashWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <LaunchSplash />
      {children}
    </>
  )
}

