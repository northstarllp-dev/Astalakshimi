"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { AlertCircle, CheckCircle2, Clock, Loader2, SearchX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { queryKeys } from "@/hooks/queries"
import { apiClient } from "@/lib/api-client"
import { getPlanById, savePlanUpgradeNotice } from "@/lib/plans"
import { showSuccessToast } from "@/components/ui/app-toast"

type Outcome = "checking" | "succeeded" | "pending" | "failed" | "unknown" | "missing"

function readStoredCheckout(): { orderId?: string; targetProfileId?: string } {
  if (typeof window === "undefined") return {}
  try {
    const raw = sessionStorage.getItem("astalakshimi.phonepeCheckout")
    return raw ? (JSON.parse(raw) as { orderId?: string; targetProfileId?: string }) : {}
  } catch {
    return {}
  }
}

function ReturnInner() {
  const router = useRouter()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const [outcome, setOutcome] = React.useState<Outcome>("checking")
  const [message, setMessage] = React.useState("")

  const stored = React.useMemo(() => readStoredCheckout(), [])
  const orderId = params.get("orderId") || stored.orderId || ""
  const targetProfileId = params.get("targetProfileId") || stored.targetProfileId || ""

  const verify = React.useCallback(async () => {
    if (!orderId) {
      setOutcome("missing")
      return
    }

    setOutcome("checking")
    setMessage("")

    try {
      const result = targetProfileId
        ? await apiClient.contacts.verifyPaidUnlock({ targetProfileId, orderId })
        : await apiClient.payments.verifyOrder({ orderId })

      if (result.success) {
        await queryClient.invalidateQueries({ queryKey: queryKeys.subscription })
        await queryClient.invalidateQueries({ queryKey: queryKeys.invoices })
        await queryClient.invalidateQueries({ queryKey: queryKeys.paid })
        await queryClient.invalidateQueries({ queryKey: queryKeys.contactUsage })
        await queryClient.invalidateQueries({ queryKey: queryKeys.interestUsage })
        await queryClient.invalidateQueries({ queryKey: queryKeys.unlockedContacts })
        sessionStorage.removeItem("astalakshimi.phonepeCheckout")
        if (targetProfileId) {
          showSuccessToast({
            title: "Contact unlocked!",
            description: "The member's contact details are now available.",
          })
        } else {
          const planSlug = "planSlug" in result ? result.planSlug : undefined
          const planName =
            ("planName" in result ? result.planName : undefined) ||
            (planSlug ? getPlanById(planSlug)?.name : undefined)
          savePlanUpgradeNotice({ planName, planSlug })
          showSuccessToast({
            title: "Plan upgraded successfully!",
            description: planName
              ? `Your plan has been successfully upgraded to ${planName}.`
              : "Your plan has been successfully upgraded.",
            variant: "plan",
          })
        }
        setOutcome("succeeded")
        router.replace(targetProfileId ? `/profiles/${targetProfileId}` : "/plans")
        return
      }

      setMessage("message" in result && result.message ? result.message : "")
      setOutcome(result.status === "FAILED" ? "failed" : "pending")
    } catch (err) {
      // Never tell the member a payment failed when we simply could not reach
      // the gateway — money may already have been deducted.
      setMessage(err instanceof Error ? err.message : "")
      setOutcome("unknown")
    }
  }, [orderId, targetProfileId, queryClient, router])

  React.useEffect(() => {
    let cancelled = false
    void verify().then(() => {
      if (cancelled) return
    })
    return () => {
      cancelled = true
    }
    // Verification runs once per order id; the retry buttons call verify() directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, targetProfileId])

  const backHref = targetProfileId ? `/profiles/${targetProfileId}` : "/plans"

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        {outcome === "checking" && (
          <>
            <Loader2 className="mx-auto h-9 w-9 animate-spin text-primary" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-bold">Confirming your payment…</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Please keep this page open. This usually takes a few seconds.
            </p>
          </>
        )}

        {outcome === "succeeded" && (
          <>
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-bold">
              {targetProfileId ? "Payment successful" : "Plan upgraded successfully!"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {targetProfileId
                ? "Your contact unlock is now active."
                : "Your plan has been successfully upgraded and is now active."}
            </p>
          </>
        )}

        {outcome === "pending" && (
          <>
            <Clock className="mx-auto h-9 w-9 text-amber-600" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-bold">Payment pending</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              PhonePe is still confirming this payment. Your{" "}
              {targetProfileId ? "contact unlock" : "plan"} is applied automatically once it
              completes — you do not need to pay again.
              {message ? ` ${message}` : ""}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={() => void verify()} variant="outline">
                Check again
              </Button>
              <Link href={backHref}>
                <Button className="w-full" variant="ghost">
                  {targetProfileId ? "Back to profile" : "Back to plans"}
                </Button>
              </Link>
            </div>
          </>
        )}

        {outcome === "failed" && (
          <>
            <AlertCircle className="mx-auto h-9 w-9 text-red-600" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-bold">Payment failed</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {message || "This payment was not completed. No money has been deducted."}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link href={backHref}>
                <Button className="w-full">Try again</Button>
              </Link>
              <Button onClick={() => void verify()} variant="ghost">
                Re-check payment status
              </Button>
            </div>
          </>
        )}

        {outcome === "unknown" && (
          <>
            <AlertCircle className="mx-auto h-9 w-9 text-amber-600" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-bold">We couldn&apos;t confirm yet</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We couldn&apos;t reach the payment gateway to confirm this order. If money was
              deducted, it will be applied automatically — please do not pay again.
              {message ? ` (${message})` : ""}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={() => void verify()} variant="outline">
                Check again
              </Button>
              <Link href={backHref}>
                <Button className="w-full" variant="ghost">
                  {targetProfileId ? "Back to profile" : "Back to plans"}
                </Button>
              </Link>
              <Link href="/support">
                <Button className="w-full" variant="ghost">
                  Contact support
                </Button>
              </Link>
            </div>
          </>
        )}

        {outcome === "missing" && (
          <>
            <SearchX className="mx-auto h-9 w-9 text-muted-foreground" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-bold">Payment not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We could not tell which order to confirm. If money was deducted, contact support
              with your payment reference and we will resolve it.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link href="/plans">
                <Button className="w-full">Back to plans</Button>
              </Link>
              <Link href="/support">
                <Button className="w-full" variant="ghost">
                  Contact support
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

export default function CheckoutReturnPage() {
  return (
    <React.Suspense
      fallback={
        <main className="p-8 text-center text-sm text-muted-foreground">
          Confirming your payment…
        </main>
      }
    >
      <ReturnInner />
    </React.Suspense>
  )
}
