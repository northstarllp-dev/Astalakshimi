"use client"

import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getPlanById, MEMBERSHIP_PLANS, PLAN_FEATURE_MATRIX, CURRENT_PLAN_ID, isSilverLaunchOfferActive, featureCell, computeAddonPrice, DURATION_ADDONS, PLAN_IDS, consumePlanUpgradeNotice, type PlanId, type PlanUpgradeNotice } from "@/lib/plans"
import { PlanCompare } from "@/components/plans/plan-compare"
import { CurrentPlanStatusCard } from "@/components/dashboard/current-plan-status-card"
import { planSelectSchema } from "@/lib/validation"
import { useProfileQuery, useSubscriptionQuery, useInvoicesQuery, useContactUsageQuery, useInterestUsageQuery } from "@/hooks/queries"
import {
  Check,
  CheckCircle2,
  Crown,
  Lock,
  Sparkles,
  X,
} from "lucide-react"

const TIER_ORDER: PlanId[] = ["free", "silver", "gold", "platinum", "diamond"]

const getNextBetterPlan = (planId: PlanId): PlanId => {
  const idx = TIER_ORDER.indexOf(planId)
  if (idx === -1 || idx >= TIER_ORDER.length - 1) return "diamond"
  return TIER_ORDER[idx + 1]
}

export default function PlansPage() {
  const router = useRouter()
  const { data: profile } = useProfileQuery()
  const { data: sub } = useSubscriptionQuery()

  const currentPlanId: PlanId = React.useMemo(() => {
    if (!sub) return "free"
    const raw = (sub.planSlug || sub.planId || sub.plan?.slug || "free").toString().toLowerCase().trim()
    return TIER_ORDER.includes(raw as PlanId) ? (raw as PlanId) : "free"
  }, [sub])

  const [selectedCompare, setSelectedCompare] = React.useState<PlanId>("silver")
  const [upgradeNotice, setUpgradeNotice] = React.useState<PlanUpgradeNotice | null>(null)

  React.useEffect(() => {
    const notice = consumePlanUpgradeNotice()
    if (notice) setUpgradeNotice(notice)
  }, [])

  React.useEffect(() => {
    const nextBetter = getNextBetterPlan(currentPlanId)
    const currIdx = TIER_ORDER.indexOf(currentPlanId)
    const selIdx = TIER_ORDER.indexOf(selectedCompare)

    // When active plan changes or if current selection is <= active plan,
    // automatically select the next higher plan!
    if (selIdx <= currIdx) {
      setSelectedCompare(nextBetter)
    }
  }, [currentPlanId])

  const current = getPlanById(currentPlanId)
  const previewPlan = getPlanById(selectedCompare)

  const choosePlan = (planId: PlanId) => {
    const parsed = planSelectSchema.safeParse({ planId })
    if (!parsed.success) return
    router.push(`/checkout?plan=${parsed.data.planId}`)
  }

  const scrollToCompare = () => {
    document.getElementById("plan-compare")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-3 py-5 sm:px-4 md:py-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="royal-label">Subscription & plans</p>
          <h1 className="mt-2 font-serif text-3xl font-bold md:text-4xl">Upgrade when you&apos;re ready</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            See what you unlock before you pay. Feature previews beat a pricing table alone.
          </p>
        </div>
        {current && (
          <Badge className="w-fit border-transparent bg-primary/10 text-primary">
            <Crown className="h-3.5 w-3.5" /> {current.name} plan
          </Badge>
        )}
      </div>

      {upgradeNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle2 className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="font-serif text-lg font-bold leading-snug">
                Plan upgraded successfully!
              </p>
              <p className="mt-0.5 text-xs text-emerald-900/80 sm:text-sm">
                {upgradeNotice.planName
                  ? `Your plan has been successfully upgraded to ${upgradeNotice.planName}. All new benefits are now active.`
                  : "Your plan has been successfully upgraded. All new benefits are now active."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUpgradeNotice(null)}
            aria-label="Dismiss upgrade confirmation"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-emerald-800/70 hover:bg-emerald-100 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <CurrentPlanStatusCard onUpgrade={scrollToCompare} />

      {isSilverLaunchOfferActive() && (
        <div className="rounded-2xl border border-secondary/40 bg-gradient-to-r from-secondary/15 via-primary/5 to-secondary/10 p-4 sm:flex sm:items-center sm:justify-between gap-4 shadow-xs">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-secondary-foreground flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-secondary" /> Launch Offer Active
            </p>
            <h3 className="mt-1 font-serif text-lg font-bold text-foreground">
              Silver Plan is Free till 11 Feb 2027
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Enjoy 10 contacts/month, mutual details, and advanced features for free until 11 Feb 2027.
            </p>
          </div>
          <Badge className="mt-2 sm:mt-0 w-fit shrink-0 border-secondary/40 bg-secondary/20 text-foreground font-semibold px-3 py-1">
            Free till Feb 11
          </Badge>
        </div>
      )}

      <div id="plan-compare">
        <PlanCompare
          currentPlanId={currentPlanId}
          selectedPlanId={selectedCompare}
          onSelect={setSelectedCompare}
          onChoose={choosePlan}
        />
      </div>



      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4 md:px-6">
          <h2 className="font-serif text-xl font-bold">Full feature comparison</h2>
          <p className="text-sm text-muted-foreground">
            Extra contacts are ₹29 each on Free and Silver after included unlocks. Mutual horoscope & contact unlock on Silver and above.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-3 font-semibold md:px-6">Feature</th>
                {MEMBERSHIP_PLANS.map((p) => (
                  <th
                    key={p.id}
                    className={`px-3 py-3 text-center font-semibold ${p.id === "gold" ? "text-gold" : ""}`}
                  >
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_FEATURE_MATRIX.map((row) => (
                <tr key={row.key} className="border-b border-border/70 last:border-0">
                  <td className="px-4 py-3 font-medium md:px-6">{row.label}</td>
                  {TIER_ORDER.map((tier) => {
                    const cell = featureCell(row[tier])
                    return (
                      <td key={tier} className="px-3 py-3 text-center">
                        {cell.type === "yes" && <Check className="mx-auto h-4 w-4 text-emerald-600" />}
                        {cell.type === "no" && <X className="mx-auto h-4 w-4 text-muted-foreground/50" />}
                        {cell.type === "text" && (
                          <span className="text-xs font-medium text-foreground/80">{cell.label}</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

    </main>
  )
}
