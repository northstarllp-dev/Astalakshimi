"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  useAcceptInterestMutation,
  useInterestUsageQuery,
  useInterestsQuery,
  useSendInterestMutation,
} from "@/hooks/queries"
import { getConnectStatus } from "@/lib/connect-status"
import { interestQuotaHint, isInterestQuotaExhausted } from "@/lib/interest-quota"
import { cn } from "@/lib/utils"
import { Check, Heart, HeartHandshake, Loader2, Sparkles } from "lucide-react"

type ConnectButtonProps = {
  profileId: string
  className?: string
  size?: "default" | "sm"
  justSent?: boolean
  isAccepting?: boolean
  isSending?: boolean
  disabled?: boolean
  title?: string
  onConnect?: () => void
  onAccept?: () => void
}

export function ConnectButton({
  profileId,
  className,
  size = "default",
  justSent = false,
  isAccepting = false,
  isSending = false,
  disabled = false,
  title,
  onConnect,
  onAccept,
}: ConnectButtonProps) {
  const router = useRouter()
  const { data: interests } = useInterestsQuery()
  const { data: usage } = useInterestUsageQuery()
  const connectMutation = useSendInterestMutation()
  const acceptMutation = useAcceptInterestMutation()

  const status = getConnectStatus(profileId, interests, { justSent })
  const sending = isSending || connectMutation.isPending
  const accepting = isAccepting || acceptMutation.isPending
  const quotaExhausted = isInterestQuotaExhausted(usage)
  const quotaTitle = quotaExhausted ? interestQuotaHint(usage) : undefined

  const handleAccept = () => {
    if (disabled || accepting) return
    if (onAccept) {
      onAccept()
      return
    }
    acceptMutation.mutate(profileId)
  }

  const handleConnect = () => {
    if (disabled) return
    if (quotaExhausted) {
      router.push("/plans")
      return
    }
    if (onConnect) {
      onConnect()
      return
    }
    connectMutation.mutate(profileId)
  }

  if (status === "mutual") {
    return (
      <Button
        size={size}
        className={cn("bg-[#067647] text-white hover:bg-[#05603a]", className)}
        onClick={() => router.push(`/inbox?thread=${profileId}`)}
      >
        <HeartHandshake className="mr-1.5 h-3.5 w-3.5 fill-current sm:mr-2 sm:h-4 sm:w-4" />
        Connected
      </Button>
    )
  }

  if (status === "accept") {
    return (
      <Button
        size={size}
        className={cn("bg-primary text-white", className)}
        disabled={accepting || disabled}
        onClick={handleAccept}
      >
        {accepting ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin sm:mr-2 sm:h-4 sm:w-4" />
            Accepting...
          </>
        ) : (
          <>
            <Check className="mr-1.5 h-3.5 w-3.5 sm:mr-2 sm:h-4 sm:w-4" />
            Accept Interest
          </>
        )}
      </Button>
    )
  }

  if (status === "sent") {
    return (
      <Button
        size={size}
        className={cn("cursor-default bg-[#b8901f] text-white hover:bg-[#b8901f]", className)}
        disabled
      >
        <Heart className="mr-1.5 h-3.5 w-3.5 fill-current sm:mr-2 sm:h-4 sm:w-4" />
        Request sent
      </Button>
    )
  }

  return (
    <Button
      size={size}
      className={className}
      disabled={sending || disabled}
      title={quotaTitle ?? title}
      onClick={handleConnect}
    >
      {sending ? (
        <>
          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin sm:mr-2 sm:h-4 sm:w-4" />
          Sending...
        </>
      ) : quotaExhausted ? (
        <>
          <Sparkles className="mr-1.5 h-3.5 w-3.5 sm:mr-2 sm:h-4 sm:w-4" />
          Upgrade to send
        </>
      ) : (
        <>
          <Heart className="mr-1.5 h-3.5 w-3.5 fill-current sm:mr-2 sm:h-4 sm:w-4" />
          Connect
        </>
      )}
    </Button>
  )
}
