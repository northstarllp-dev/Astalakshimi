import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"
import { LegalContactSection } from "@/components/legal/legal-contact-section"
import { TERMS_META, TERMS_SECTIONS, type TermsBlock } from "@/lib/legal/terms-content"

export const metadata: Metadata = {
  title: "Terms of Use | Astalakshimi Matrimony",
  description:
    "Terms of Use for Astalakshimi Matrimony — eligibility, member conduct, memberships, refunds, privacy, and grievance redressal.",
}

function PlaceholderHint({ text }: { text: string }) {
  const parts = text.split(/(\[[A-Z0-9_]+\])/g)
  return (
    <>
      {parts.map((part, i) =>
        /^\[[A-Z0-9_]+\]$/.test(part) ? (
          <code
            key={`${part}-${i}`}
            className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-primary"
          >
            {part}
          </code>
        ) : (
          <span key={`${i}-${part.slice(0, 12)}`}>{part}</span>
        ),
      )}
    </>
  )
}

function Block({ block }: { block: TermsBlock }) {
  if (block.type === "p") {
    return (
      <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
        <PlaceholderHint text={block.text} />
      </p>
    )
  }
  if (block.type === "note") {
    return (
      <p className="rounded-xl border border-secondary/30 bg-muted/60 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
        <PlaceholderHint text={block.text} />
      </p>
    )
  }
  const ListTag = block.type === "ol" ? "ol" : "ul"
  return (
    <ListTag
      className={
        block.type === "ol"
          ? "list-decimal space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]"
          : "list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]"
      }
    >
      {block.items.map((item) => (
        <li key={item.slice(0, 48)}>
          <PlaceholderHint text={item} />
        </li>
      ))}
    </ListTag>
  )
}

export default function TermsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">Legal</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Terms of Use
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Version {TERMS_META.version} · Effective {TERMS_META.effectiveDateLabel} · Draft updated{" "}
          {TERMS_META.lastUpdatedLabel}
        </p>

        <div className="mt-6 space-y-3 rounded-2xl border border-secondary/25 bg-card p-4 text-sm leading-relaxed text-muted-foreground sm:p-5">
          <p>
            Welcome to Sri Astalakshmi Matrimony. These Terms of Use govern your access and use of our matrimonial matchmaking services.
            Please also review our companion policies:{" "}
            <Link href="/privacy" className="font-medium text-primary underline-offset-2 hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/refund" className="font-medium text-primary underline-offset-2 hover:underline">
              Refund &amp; Cancellation Policy
            </Link>
            .
          </p>
        </div>

        <nav
          aria-label="Terms sections"
          className="mt-8 rounded-2xl border border-border bg-card/80 p-4 sm:p-5"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-secondary">On this page</p>
          <ol className="columns-1 gap-6 space-y-1.5 text-sm sm:columns-2">
            {TERMS_SECTIONS.map((section) => (
              <li key={section.id} className="break-inside-avoid">
                <a href={`#${section.id}`} className="text-foreground/80 hover:text-primary">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 space-y-10">
          {TERMS_SECTIONS.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
                {section.title}
              </h2>
              <div className="space-y-3">
                {section.blocks.map((block, index) => (
                  <Block key={`${section.id}-${index}`} block={block} />
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-12">
          <LegalContactSection
            title="Have Questions About Our Terms?"
            description="Our member support and grievance officers are available to assist with any legal, profile, or platform questions."
            subject="Terms of Use Inquiry"
          />
        </div>

        <p className="mt-8 border-t border-border pt-6 text-xs text-muted-foreground">
          Sri Astalakshmi Matrimony is a matrimonial matchmaking platform operated by Sri Astalakshmi Groups. 
          All rights reserved.
        </p>
      </main>

      <SiteFooter />
    </div>
  )
}
