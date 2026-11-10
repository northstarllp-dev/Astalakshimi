import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"
import { LegalContactSection } from "@/components/legal/legal-contact-section"
import { CheckCircle2, AlertCircle, RefreshCw, Clock, ShieldAlert } from "lucide-react"

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | Sri Astalakshmi Matrimony",
  description:
    "Official Refund & Cancellation Policy for Sri Astalakshmi Matrimony memberships and add-on packs. Transparent 7-day guarantee, cancellation process, and billing dispute resolution.",
}

const REFUND_SECTIONS = [
  {
    id: "overview",
    title: "1. Overview & Scope",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          Sri Astalakshmi Matrimony (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;), operated by{" "}
          <strong>Sri Astalakshmi Groups</strong>, strives to provide genuine, family-oriented matchmaking services.
          We maintain a fair, transparent, and consumer-friendly refund policy in accordance with the Consumer
          Protection (E-Commerce) Rules, 2020 and Indian commercial standards.
        </p>
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          This policy applies to all paid membership tiers (Silver, Gold, Diamond, and Assisted Matchmaking) as well
          as any optional contact unlock add-on packs purchased through our platform (
          <a href="https://astalakshimi.com" className="text-primary underline">
            astalakshimi.com
          </a>
          ).
        </p>
      </div>
    ),
  },
  {
    id: "seven-day-guarantee",
    title: "2. 7-Day Refund Guarantee (Fair Use)",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          We provide a <strong>100% money-back refund within 7 calendar days</strong> from the date of purchase,
          provided the following fair-use conditions are satisfied:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            <strong>No Paid Contacts Unlocked:</strong> The member has not viewed, unlocked, or requested contact
            numbers of other profiles using the paid quota granted by the plan.
          </li>
          <li>
            <strong>Within 7 Days:</strong> The written refund request is submitted within 7 calendar days of the
            transaction timestamp.
          </li>
          <li>
            <strong>Account in Good Standing:</strong> The profile is not suspended or under investigation for
            harassment, false credentials, or breach of our Terms of Use.
          </li>
        </ul>
        <div className="rounded-xl border border-secondary/30 bg-muted/50 p-4 text-xs leading-relaxed text-muted-foreground">
          <strong>Why this condition?</strong> Phone numbers and verified contact details of prospective brides and
          grooms are proprietary, confidential assets. Once contact numbers have been revealed or consumed, the
          service is considered delivered, and the fee cannot be refunded.
        </div>
      </div>
    ),
  },
  {
    id: "non-refundable",
    title: "3. Non-Refundable Situations",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          Refunds cannot be granted in the following scenarios:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            <strong>Contacts Have Been Unlocked:</strong> If one or more contact numbers have been unlocked or
            accessed through the paid plan benefits.
          </li>
          <li>
            <strong>Requests Made After 7 Days:</strong> Refund requests raised beyond 7 calendar days from the date of
            successful payment.
          </li>
          <li>
            <strong>Marriage Finalization Elsewhere:</strong> If a member finds a match outside the platform or
            decides to discontinue searching prior to plan expiry. In such cases, the plan remains valid until its
            scheduled expiry date, but unused portions cannot be prorated or refunded.
          </li>
          <li>
            <strong>Policy Violations:</strong> If an account is banned, suspended, or terminated by our moderation team
            due to fake profiles, abusive behavior, impersonation, or financial solicitation.
          </li>
        </ul>
      </div>
    ),
  },
  {
    id: "duplicate-payments",
    title: "4. Duplicate Payments & Technical Gateway Errors",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          In the event of accidental double debit, network timeout, or payment gateway glitch where your account was
          charged more than once for a single membership:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>The excess transaction will be refunded <strong>100% automatically</strong>.</li>
          <li>
            If an auto-reversal is not reflected within 48 hours, notify our support team with the transaction
            reference or bank statement screenshot.
          </li>
          <li>We will verify and issue the refund directly through our payment gateway (PhonePe).</li>
        </ul>
      </div>
    ),
  },
  {
    id: "free-silver-offer",
    title: "5. Free Silver Launch Offer (Zero Charge)",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          Sri Astalakshmi Matrimony is currently offering the <strong>Silver Plan for FREE until February 11, 2027</strong>{" "}
          as part of our celebration launch.
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>This offer carries ₹0 membership cost. No credit card or pre-authorization is required to enroll.</li>
          <li>There is no automatic recurring billing or hidden subscription renewal fees attached to this offer.</li>
          <li>Members enjoy free verified matching and Silver tier benefits during this promotional window.</li>
        </ul>
      </div>
    ),
  },
  {
    id: "how-to-request",
    title: "6. How to Request a Refund or Cancellation",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          To initiate a cancellation or refund request, please follow these steps:
        </p>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            Send an email to{" "}
            <a
              href="mailto:sriashtalakshmimatrimony@gmail.com?subject=Refund%20Request"
              className="font-medium text-primary underline"
            >
              sriashtalakshmimatrimony@gmail.com
            </a>{" "}
            or contact us via WhatsApp / Call at <strong>+91 97892 54680</strong>.
          </li>
          <li>
            Include your <strong>Registered Phone Number</strong>, <strong>Profile ID / Name</strong>,{" "}
            <strong>Transaction / Order ID</strong>, and a brief description of the reason for the request.
          </li>
          <li>
            Our support desk will acknowledge your ticket within <strong>24 hours</strong> and verify whether the 7-day
            and contact unlock criteria are met.
          </li>
        </ol>
      </div>
    ),
  },
  {
    id: "timeline-settlement",
    title: "7. Processing Timelines & Payout Method",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          Once approved, refunds are initiated immediately through the original payment method:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li><strong>UPI Payments:</strong> Credited back to the originating VPA within 24 to 48 hours.</li>
          <li><strong>Net Banking / Debit / Credit Cards:</strong> Settled within 5 to 7 standard business banking days, depending on your issuing bank.</li>
          <li>Refund confirmation with gateway reference numbers will be sent to your registered email and phone via SMS.</li>
        </ul>
      </div>
    ),
  },
]

export default function RefundPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
        {/* Breadcrumb / Tag */}
        <div className="flex items-center gap-2">
          <span className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">
            Billing &amp; Policies
          </span>
          <span className="text-muted-foreground/50">·</span>
          <span className="text-xs text-muted-foreground">Consumer Protection Compliant</span>
        </div>

        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Refund &amp; Cancellation Policy
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Version 1.0 · Effective 10 November 2026 · Sri Astalakshmi Groups
        </p>

        {/* Highlight Cards */}
        <div className="mt-6 grid gap-3 rounded-2xl border border-secondary/25 bg-card p-5 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">7-Day Guarantee</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Full refund if no contact details were unlocked or consumed.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-secondary/20 p-2 text-secondary shrink-0">
              <RefreshCw className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Duplicate Charges</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                100% automatic reversal for gateway timeouts or duplicate debits.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Fast Resolution</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Acknowledged within 24 hours · Settled in 5–7 banking days.
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Table of Contents */}
        <nav
          aria-label="Refund Policy Sections"
          className="mt-8 rounded-2xl border border-border bg-card/80 p-4 sm:p-5"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-secondary">
            On this page
          </p>
          <ol className="columns-1 gap-6 space-y-1.5 text-sm sm:columns-2">
            {REFUND_SECTIONS.map((section) => (
              <li key={section.id} className="break-inside-avoid">
                <a href={`#${section.id}`} className="text-foreground/80 hover:text-primary transition-colors">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* Policy Body */}
        <div className="mt-10 space-y-10">
          {REFUND_SECTIONS.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
                {section.title}
              </h2>
              {section.content}
            </section>
          ))}
        </div>

        {/* Companion Links */}
        <div className="mt-12 rounded-xl border border-border/80 bg-muted/40 p-4 text-xs text-muted-foreground">
          Companion Policies:{" "}
          <Link href="/terms" className="text-primary font-medium hover:underline">
            Terms of Use
          </Link>{" "}
          ·{" "}
          <Link href="/privacy" className="text-primary font-medium hover:underline">
            Privacy Policy
          </Link>{" "}
          ·{" "}
          <Link href="/plans" className="text-primary font-medium hover:underline">
            Membership Plans
          </Link>
        </div>

        {/* Contact & Refund Support Section */}
        <div className="mt-8">
          <LegalContactSection
            title="Need Help With a Refund or Billing?"
            description="Our billing and customer care team is available to assist you with transaction queries, duplicate payments, or cancellation requests."
            subject="Billing & Refund Request"
          />
        </div>

        <p className="mt-8 border-t border-border pt-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} Sri Astalakshmi Groups. All rights reserved.
        </p>
      </main>

      <SiteFooter />
    </div>
  )
}
