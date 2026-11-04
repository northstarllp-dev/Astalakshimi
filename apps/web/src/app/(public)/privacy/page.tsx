import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"

export const metadata: Metadata = {
  title: "Privacy Policy | Astalakshimi Matrimony",
  description: "Privacy Policy for Astalakshimi Matrimony — document coming soon.",
}

export default function PrivacyStubPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-14">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">Legal</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-foreground sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Our full Privacy Policy (DPDP notice) is being drafted. Until it is published, please read how we
          describe data use in our{" "}
          <Link href="/terms#privacy" className="font-medium text-primary underline-offset-2 hover:underline">
            Terms of Use — Privacy &amp; personal data
          </Link>
          .
        </p>
        <p className="mt-6 text-sm text-muted-foreground">
          Questions: see the Grievance Officer details in the{" "}
          <Link href="/terms#grievance" className="font-medium text-primary underline-offset-2 hover:underline">
            Terms of Use
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
