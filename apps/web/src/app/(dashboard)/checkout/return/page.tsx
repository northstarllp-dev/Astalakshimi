"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { queryKeys } from "@/hooks/queries"
import { apiClient } from "@/lib/api-client"

type Outcome = "checking" | "pending" | "failed" | "missing"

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

  React.useEffect(() => {
    const stored = readStoredCheckout()
    const orderId = params.get("orderId") || stored.orderId || ""
    const targetProfileId = params.get("targetProfileId") || stored.targetProfileId || ""
    if (!orderId) {
      setOutcome("missing")
      return
    }

    let cancelled = false
    const verify = async () => {
      try {
        const result = targetProfileId
          ? await apiClient.contacts.verifyPaidUnlock({ targetProfileId, orderId })
          : await apiClient.payments.verifyOrder({ orderId })
        if (cancelled) return
        if (result.success) {
          await queryClient.invalidateQueries({ queryKey: queryKeys.subscription })
          await queryClient.invalidateQueries({ queryKey: queryKeys.invoices })
          await queryClient.invalidateQueries({ queryKey: queryKeys.paid })
          await queryClient.invalidateQueries({ queryKey: queryKeys.contactUsage })
          await queryClient.invalidateQueries({ queryKey: queryKeys.interestUsage })
          await queryClient.invalidateQueries({ queryKey: queryKeys.unlockedContacts })
          sessionStorage.removeItem("astalakshimi.phonepeCheckout")
          router.replace(targetProfileId ? `/profiles/${targetProfileId}` : "/plans")
          return
        }
        setOutcome(result.status === "FAILED" ? "failed" : "pending")
        setMessage("message" in result && result.message ? result.message : "")
      } catch (err) {
        if (cancelled) return
        setOutcome("failed")
        setMessage(err instanceof Error ? err.message : "Payment could not be confirmed.")
      }
    }

    void verify()
    return () => {
      cancelled = true
    }
  }, [params, queryClient, router])

  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      {outcome === "checking" && (
        <p className="text-sm text-muted-foreground">Confirming your payment…</p>
      )}
      {outcome === "pending" && (
        <>
          <h1 className="font-serif text-2xl font-bold">Payment pending</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            PhonePe is still confirming this payment. Your plan or contact unlock is applied once it completes.
            {message ? ` ${message}` : ""}
          </p>
          <Link href="/plans">
            <Button className="mt-6" variant="outline">Back to plans</Button>
          </Link>
        </>
      )}
      {outcome === "failed" && (
        <>
          <h1 className="font-serif text-2xl font-bold">Payment failed</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {message || "This payment was not completed."}
          </p>
          <Link href="/plans">
            <Button className="mt-6">Back to checkout</Button>
          </Link>
        </>
      )}
      {outcome === "missing" && (
        <>
          <h1 className="font-serif text-2xl font-bold">Payment not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We could not tell which order to confirm.
          </p>
          <Link href="/plans">
            <Button className="mt-6">Back to plans</Button>
          </Link>
        </>
      )}
    </main>
  )
}

export default function CheckoutReturnPage() {
  return (
    <React.Suspense fallback={<main className="p-8 text-center text-sm text-muted-foreground">Confirming your payment…</main>}>
      <ReturnInner />
    </React.Suspense>
  )
}
