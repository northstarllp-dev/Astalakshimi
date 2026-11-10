import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"
import { Mail, Phone, ShieldCheck } from "lucide-react"

export const metadata: Metadata = {
  title: "Member Support | Astalakshimi Matrimony",
  description:
    "Contact Astalakshimi Matrimony member support for help with your account, profile review, payments, or safety concerns.",
}

const SUPPORT_PHONE = "+91 97892 54680"
const SUPPORT_PHONE_HREF = "tel:+919789254680"
const SUPPORT_EMAIL = "sriashtalakshmimatrimony@gmail.com"

const quickLinks = [
  { href: "/login", label: "Login help" },
  { href: "/profile/edit", label: "Update your profile" },
  { href: "/plans", label: "Membership plans" },
  { href: "/refund", label: "Refund & cancellation policy" },
]

export default function SupportPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-14">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">Help</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
          Member Support
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Need help with your account, profile review, payments, or a safety concern? Reach the
          Astalakshimi support team using the details below.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <a
            href={SUPPORT_PHONE_HREF}
            className="rounded-2xl border border-secondary/25 bg-card p-5 transition-colors hover:border-secondary/50"
          >
            <Phone className="h-5 w-5 text-primary" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Call us
            </p>
            <p className="mt-1 font-medium text-foreground">{SUPPORT_PHONE}</p>
          </a>

          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Member%20support`}
            className="rounded-2xl border border-secondary/25 bg-card p-5 transition-colors hover:border-secondary/50"
          >
            <Mail className="h-5 w-5 text-primary" />
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Email us
            </p>
            <p className="mt-1 break-all font-medium text-foreground">{SUPPORT_EMAIL}</p>
          </a>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          Support hours: 10:00–18:00 IST, Monday–Saturday (excluding public holidays).
        </p>

        <section className="mt-10">
          <h2 className="font-serif text-xl font-semibold text-foreground">Quick links</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {quickLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10 rounded-2xl border border-secondary/25 bg-card p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="font-serif text-xl font-semibold text-foreground">Safety & grievances</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Never share OTPs or send money to another member. To report a fake profile, harassment,
            or a privacy concern, email us with the profile link and any screenshots. Formal
            grievance details are in the{" "}
            <Link
              href="/terms#grievance"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Terms of Use
            </Link>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
