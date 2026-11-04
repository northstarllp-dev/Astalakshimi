import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | Astalakshimi Matrimony",
  description: "Refund and cancellation policy for Astalakshimi Matrimony memberships — document coming soon.",
}

export default function RefundStubPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-14">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">Legal</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
          Refund &amp; Cancellation Policy
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          The full Refund &amp; Cancellation Policy is being drafted. Until then, the membership refund summary
          in our Terms applies:
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85">
          <li>
            Full refund within <strong>7 days</strong> of purchase if no paid contacts or credits were used.
          </li>
          <li>Non-refundable once paid contact or credit benefits have been used.</li>
          <li>Memberships are personal and non-transferable.</li>
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          See{" "}
          <Link
            href="/terms#membership"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Terms of Use — Paid membership
          </Link>{" "}
          for the current wording.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
