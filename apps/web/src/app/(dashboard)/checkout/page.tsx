"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import * as React from "react"
import Link from "next/link"
import { getPlanById, savePlanUpgradeNotice, isSilverLaunchOfferActive, type PlanId } from "@/lib/plans"
import { showSuccessToast } from "@/components/ui/app-toast"
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react"
import { queryKeys } from "@/hooks/queries"
import { useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api-client"

function CheckoutInner() {
  const router = useRouter()
  const params = useSearchParams()
  const planId = (params.get("plan") || "gold") as PlanId | "extra_contact"
  let plan: any = getPlanById(planId as string)
  if (planId === "extra_contact") {
    plan = {
      id: "extra_contact",
      name: "Extra Contact Unlock",
      price: `₹29`,
      priceInPaise: 2900,
      period: "One-time",
      tagline: "Instantly unlock one mobile number.",
      unlocks: ["1 Contact Unlock"]
    }
  }
  const queryClient = useQueryClient()
  const [paying, setPaying] = React.useState(false)
  const [done, setDone] = React.useState(false)
  const [error, setError] = React.useState("")
  const [alreadyActiveMessage, setAlreadyActiveMessage] = React.useState("")

  if (!plan) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10 text-center">
        <p className="font-semibold">Plan not found</p>
        <Link href="/plans">
          <Button className="mt-4">Back to plans</Button>
        </Link>
      </main>
    )
  }

  // Silver is free during the launch offer — the backend grants it without a
  // payment, so the checkout must never present ₹299.
  const isSilverLaunchFree = planId === "silver" && isSilverLaunchOfferActive()
  const priced =
    plan.priceInPaise === 0 || isSilverLaunchFree
      ? { label: "Free", paise: 0 }
      : { label: plan.price, paise: plan.priceInPaise }
  const unlocks = plan.unlocks || []
  const isPaidPlan = plan.priceInPaise > 0 && !isSilverLaunchFree

  const finishCheckout = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.subscription })
    await queryClient.invalidateQueries({ queryKey: queryKeys.invoices })
    await queryClient.invalidateQueries({ queryKey: queryKeys.paid })
    await queryClient.invalidateQueries({ queryKey: queryKeys.contactUsage })
    await queryClient.invalidateQueries({ queryKey: queryKeys.interestUsage })
    await queryClient.invalidateQueries({ queryKey: queryKeys.unlockedContacts })
    if (planId === "extra_contact") {
      showSuccessToast({
        title: "Contact unlocked!",
        description: "The member's contact details are now available.",
      })
    } else {
      savePlanUpgradeNotice({ planName: plan.name, planSlug: plan.id })
      showSuccessToast({
        title: "Plan upgraded successfully!",
        description: `Your plan has been successfully upgraded to ${plan.name}.`,
        variant: "plan",
      })
    }
    setPaying(false)
    setDone(true)
    window.setTimeout(() => {
      if (planId === "extra_contact") {
        router.push(`/profiles/${params.get("targetProfileId")}`)
      } else {
        router.push("/plans")
      }
    }, 1400)
  }

  const confirm = async () => {
    setError("")
    setPaying(true)

    try {
      if (plan.id === "extra_contact") {
        const targetId = params.get("targetProfileId")
        if (!targetId) throw new Error("Missing target profile ID.")
        const order = await apiClient.contacts.createPaidOrder(targetId)

        if (!order.redirectUrl) {
          throw new Error("Payment could not be started.")
        }
        sessionStorage.setItem(
          "astalakshimi.phonepeCheckout",
          JSON.stringify({
            orderId: order.orderId,
            targetProfileId: order.targetProfileId || targetId,
          }),
        )
        window.location.assign(order.redirectUrl)
        return
      }

      const order = await apiClient.payments.createOrder(plan.id)

      // Already held (free launch offer or an active higher tier) — never charge twice.
      if (order.alreadyActive) {
        setPaying(false)
        setAlreadyActiveMessage(order.message || `You already have the ${plan.name} plan.`)
        return
      }

      if (order.freeActivated) {
        await finishCheckout()
        return
      }

      if (order.redirectUrl) {
        const targetId = params.get("targetProfileId")
        sessionStorage.setItem(
          "astalakshimi.phonepeCheckout",
          JSON.stringify({
            orderId: order.orderId,
            targetProfileId: targetId,
          }),
        )
        window.location.assign(order.redirectUrl)
        return
      }

      throw new Error(
        isPaidPlan
          ? "Payment could not be started."
          : "Could not activate this plan. Please try again.",
      )
    } catch (err: any) {
      console.error("Payment error:", err)
      setError(err?.message || "Payment processing failed. Please try again.")
      setPaying(false)
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-3 py-5 sm:px-4 md:py-8">
      <div className="flex items-center gap-3">
        <Link
          href="/plans"
          className="tap-target inline-flex items-center justify-center rounded-full border border-border bg-card"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="font-serif text-2xl font-bold">{isPaidPlan ? "Upgrade checkout" : "Free plan activation"}</h1>
          <p className="text-xs text-muted-foreground">
            {isPaidPlan ? "Complete your payment below" : "No payment needed"}
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <p className="text-xs font-semibold tracking-[0.2em] text-gold uppercase">Selected plan</p>
            <h2 className="mt-2 font-serif text-3xl font-bold">{plan.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>
            <p className="mt-4 font-serif text-4xl font-bold text-primary">{priced.label}</p>
            <p className="text-xs text-muted-foreground">/ {isSilverLaunchFree ? "till 11 Feb 2027" : plan.period}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">You&apos;ll unlock</p>
            <ul className="mt-4 space-y-2">
              {unlocks.map((item: string) => (
                <li key={item} className="flex items-center gap-2 text-sm">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          {done ? (
            <div className="py-8 text-center text-emerald-900">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <p className="mt-3 font-serif text-2xl font-bold">{isPaidPlan ? "Payment successful" : "Plan activated"}</p>
              <p className="mt-1 text-sm text-emerald-800/80">
                {planId === "extra_contact"
                  ? `${plan.name} is active. Returning to profile…`
                  : `Your plan has been successfully upgraded to ${plan.name}. Returning to plans…`}
              </p>
            </div>
          ) : (
            <>
              <h3 className="font-semibold">{isPaidPlan ? "Complete payment" : "Activate free plan"}</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {isPaidPlan
                  ? "You will be securely redirected to the payment gateway."
                  : "No payment is required for the free plan."}
              </p>

              {error && (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {error}
                </p>
              )}

              {alreadyActiveMessage && (
                <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                  {alreadyActiveMessage}{" "}
                  <Link href="/plans" className="font-semibold underline">
                    View your plans
                  </Link>
                </p>
              )}

              <Button className="mt-5 w-full" size="lg" disabled={paying} onClick={confirm}>
                {paying
                  ? "Processing…"
                  : isPaidPlan
                    ? `Pay ${priced.label}`
                    : "Activate free plan"}
              </Button>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                {isPaidPlan
                  ? "Secure payments powered by PhonePe."
                  : "You can switch plans later from the plans page."}
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

export default function CheckoutPage() {
  return (
    <React.Suspense fallback={<main className="p-8 text-center text-sm text-muted-foreground">Loading checkout…</main>}>
      <CheckoutInner />
    </React.Suspense>
  )
}
