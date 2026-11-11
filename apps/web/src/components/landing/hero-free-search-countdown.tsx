"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

/** Free Silver plan offer: valid till 11 Feb 2027 (IST). */
export const FREE_PROFILE_SEARCH_ENDS_AT = new Date("2027-02-11T23:59:59+05:30")

type TimeLeft = {
  days: number
  hours: number
  minutes: number
  expired: boolean
}

function getTimeLeft(end: Date): TimeLeft {
  const diff = end.getTime() - Date.now()
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, expired: true }
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((diff / (1000 * 60)) % 60)
  return { days, hours, minutes, expired: false }
}

/** Slim maroon promo strip  replaces the Days/Hrs/Min/Sec timeline. */
export function HeroFreeSearchCountdown({ className }: { className?: string }) {
  const [left, setLeft] = React.useState<TimeLeft>(() => getTimeLeft(FREE_PROFILE_SEARCH_ENDS_AT))

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setLeft(getTimeLeft(FREE_PROFILE_SEARCH_ENDS_AT))
    }, 60_000)
    return () => window.clearInterval(id)
  }, [])

  if (left.expired) return null

  return (
    <p
      className={cn(
        "bg-primary px-4 py-2.5 text-center text-[13px] leading-snug text-primary-foreground",
        className
      )}
    >
      <span className="font-semibold">Launch Celebration: Silver plan is FREE</span>
      {" till Feb 11, 2027 · "}
      <span suppressHydrationWarning className="tabular-nums">
        {left.days}d {left.hours}h {left.minutes}m left
      </span>
    </p>
  )
}
