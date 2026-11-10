import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"
import { LegalContactSection } from "@/components/legal/legal-contact-section"
import { ShieldCheck, Lock, EyeOff, UserCheck, FileText } from "lucide-react"

export const metadata: Metadata = {
  title: "Privacy Policy | Sri Astalakshmi Matrimony",
  description:
    "Privacy Policy and data protection practices for Sri Astalakshmi Matrimony — compliance with Digital Personal Data Protection (DPDP) Act 2023, member rights, photo privacy, and contact confidentiality.",
}

const PRIVACY_SECTIONS = [
  {
    id: "introduction",
    title: "1. Introduction & Data Fiduciary Details",
    content: (
      <>
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          Sri Astalakshmi Matrimony (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;), operated by{" "}
          <strong>Sri Astalakshmi Groups</strong>, is committed to safeguarding the privacy and personal data
          of our members and their families. This Privacy Policy sets out how we collect, process, store,
          and protect your personal data when you access or use our website (
          <a href="https://astalakshimi.com" className="text-primary underline">
            astalakshimi.com
          </a>
          ) and related applications (collectively, the &quot;Platform&quot;).
        </p>
        <p className="mt-3 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          For the purposes of the <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong> and the
          Information Technology Act, 2000, Sri Astalakshmi Groups acts as a <strong>Data Fiduciary</strong> in
          relation to personal data processed on the Platform.
        </p>
      </>
    ),
  },
  {
    id: "information-collected",
    title: "2. Information We Collect",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          To provide genuine, verified matrimonial matchmaking services, we collect information in the
          following categories:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            <strong>Account &amp; Registration Details:</strong> Full name, phone number, email address,
            relationship to registrant (e.g. self, parent, sibling), date of birth, gender, and marital status.
          </li>
          <li>
            <strong>Matrimonial &amp; Community Profile:</strong> Religion, caste/sub-caste, mother tongue,
            gothram, nakshatra/rashi, height, education, occupation, company, annual income, city, state,
            and family details.
          </li>
          <li>
            <strong>Photographs &amp; Media:</strong> Profile photos, family photos, and horoscope charts
            uploaded by you.
          </li>
          <li>
            <strong>Identity Verification Materials:</strong> Government ID (such as Aadhaar, Voter ID, or
            Passport) and live selfie verification submitted to verify profile authenticity. All verification
            documents are stored in an encrypted vault bucket and are never displayed publicly.
          </li>
          <li>
            <strong>Usage &amp; Interaction Data:</strong> Profiles shortlisted, interest requests sent or
            received, messages exchanged via in-app chat, contact unlocks, and browsing preferences.
          </li>
          <li>
            <strong>Transaction &amp; Payment Records:</strong> Order IDs, plan purchased (Free, Silver, Gold,
            Diamond), payment timestamps, and payment gateway reference codes. We do not store sensitive credit
            card numbers or UPI PINs; transactions are securely processed by authorized payment aggregators
            (e.g., PhonePe).
          </li>
        </ul>
      </div>
    ),
  },
  {
    id: "how-we-use-information",
    title: "3. How We Use Your Information",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          We use your data solely for legitimate, lawful matrimonial matchmaking purposes, including:
        </p>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            <strong>Profile Matching &amp; Search:</strong> Recommending compatible prospective brides and
            grooms based on age, community, education, profession, location, and lifestyle preferences.
          </li>
          <li>
            <strong>Profile Verification:</strong> Authenticating member identities to maintain a trustworthy,
            scam-free matrimonial community.
          </li>
          <li>
            <strong>Communication &amp; Contact Sharing:</strong> Facilitating mutual interest exchange, in-app
            messaging, and sharing contact numbers strictly according to your privacy settings and membership quotas.
          </li>
          <li>
            <strong>Service &amp; Security Alerts:</strong> Sending one-time passwords (OTPs), interest alerts,
            security notifications, and customer service updates via SMS, WhatsApp, email, or in-app notifications.
          </li>
          <li>
            <strong>Safety &amp; Fraud Prevention:</strong> Detecting fraudulent, fake, or duplicate profiles,
            preventing harassment, and complying with statutory obligations under Indian law.
          </li>
        </ol>
      </div>
    ),
  },
  {
    id: "privacy-controls",
    title: "4. Profile Visibility & Member Privacy Controls",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          We empower every member with granular privacy controls over their personal data:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            <strong>Contact Number Protection:</strong> Your phone number is masked by default from public view.
            Only registered, authenticated members with valid membership entitlements who unlock your contact
            (or after mutual interest acceptance) can view it.
          </li>
          <li>
            <strong>Photo Privacy Settings:</strong> You can choose whether your profile photos are visible to
            all verified members or visible only upon request approval.
          </li>
          <li>
            <strong>Horoscope Privacy:</strong> You can choose whether your horoscope/kundali chart is publicly
            viewable by matching profiles or shared only on request.
          </li>
          <li>
            <strong>Profile Deactivation / Incognito:</strong> You can temporarily hide your profile from search
            results whenever you need a break or during mutual courtship.
          </li>
        </ul>
      </div>
    ),
  },
  {
    id: "sharing-third-parties",
    title: "5. Information Sharing & Third Parties",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <strong>We never sell, rent, or trade your personal data to any marketing agencies or data brokers.</strong>
        </p>
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          We share your data only in the following strictly limited circumstances:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>
            <strong>With Prospective Matches:</strong> Basic matrimonial details (name, photos, community,
            education, profession) are visible to other verified members on the Platform.
          </li>
          <li>
            <strong>Trusted Cloud Infrastructure:</strong> We store application data with reputable cloud providers
            (e.g., AWS Asia Pacific / Mumbai region) under strict confidentiality and encryption standards.
          </li>
          <li>
            <strong>Authorized Service Providers:</strong> Regulated payment gateways (PhonePe) for payment
            processing, and telecom/SMS gateway partners (e.g., apitxt / WhatsApp Business API) for delivering OTPs
            and transactional alerts.
          </li>
          <li>
            <strong>Legal &amp; Regulatory Obligations:</strong> When strictly required by law enforcement
            agencies, court orders, or statutory authorities pursuant to the Information Technology Act, 2000.
          </li>
        </ul>
      </div>
    ),
  },
  {
    id: "data-security",
    title: "6. Data Security & Storage",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          We employ industry-standard administrative, technical, and physical security measures to safeguard your
          data:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li>All network communications are encrypted in transit using Transport Layer Security (TLS 1.3 / HTTPS).</li>
          <li>Database records and sensitive tokens are stored using enterprise encryption at rest.</li>
          <li>
            Verification IDs and selfie verification photos are segregated in a secure Amazon S3 vault bucket and
            accessed solely through short-lived presigned URLs by authorized internal verification officers.
          </li>
          <li>Session authentication is managed via secure, HTTP-only, encrypted JWT tokens.</li>
        </ul>
      </div>
    ),
  },
  {
    id: "retention-deletion",
    title: "7. Data Retention & Account Deletion",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          We retain your profile data only as long as your account remains active or as required to fulfill
          matrimonial matchmaking services.
        </p>
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <strong>Account Deletion:</strong> Once your marriage is finalized or if you wish to discontinue use,
          you may delete your profile at any time through the Settings page or by emailing{" "}
          <a href="mailto:sriashtalakshmimatrimony@gmail.com" className="text-primary underline font-medium">
            sriashtalakshmimatrimony@gmail.com
          </a>
          . Upon account deletion, your profile will immediately disappear from search results, and your personal data
          will be safely purged within 30 days, except records required to be retained by tax, payment, or statutory
          laws.
        </p>
      </div>
    ),
  },
  {
    id: "dpdp-rights",
    title: "8. Your Rights Under the DPDP Act, 2023",
    content: (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          As a Data Principal under Indian law, you are entitled to exercise the following rights:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85 sm:text-[0.95rem]">
          <li><strong>Right to Access:</strong> View and request a summary of the personal data we hold about you.</li>
          <li><strong>Right to Rectification:</strong> Edit or update inaccurate or incomplete information in your profile.</li>
          <li><strong>Right to Erasure:</strong> Request the deletion of your personal data when no longer needed.</li>
          <li><strong>Right to Grievance Redressal:</strong> Submit a complaint regarding data processing to our Grievance Officer.</li>
          <li><strong>Right to Nominate:</strong> Nominate an individual to exercise your rights in the event of death or incapacity.</li>
        </ul>
      </div>
    ),
  },
]

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-14">
        {/* Breadcrumb / Tag */}
        <div className="flex items-center gap-2">
          <span className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">
            Legal &amp; Trust
          </span>
          <span className="text-muted-foreground/50">·</span>
          <span className="text-xs text-muted-foreground">DPDP Act, 2023 Compliant</span>
        </div>

        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Version 1.0 · Effective 10 November 2026 · Sri Astalakshmi Groups
        </p>

        {/* Highlights Banner */}
        <div className="mt-6 grid gap-3 rounded-2xl border border-secondary/25 bg-card p-5 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Contact Privacy</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Phone numbers are masked by default and unlocked with consent.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-secondary/20 p-2 text-secondary shrink-0">
              <EyeOff className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Photo Control</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Display photos publicly or only upon your express approval.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400 shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Encrypted Vault</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Verification documents are securely stored in private AWS S3 vaults.
              </p>
            </div>
          </div>
        </div>

        {/* Table of Contents */}
        <nav
          aria-label="Privacy Policy Sections"
          className="mt-8 rounded-2xl border border-border bg-card/80 p-4 sm:p-5"
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-secondary">
            On this page
          </p>
          <ol className="columns-1 gap-6 space-y-1.5 text-sm sm:columns-2">
            {PRIVACY_SECTIONS.map((section) => (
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
          {PRIVACY_SECTIONS.map((section) => (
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
          <Link href="/refund" className="text-primary font-medium hover:underline">
            Refund &amp; Cancellation Policy
          </Link>{" "}
          ·{" "}
          <Link href="/support" className="text-primary font-medium hover:underline">
            Member Support
          </Link>
        </div>

        {/* Contact & Grievance Section */}
        <div className="mt-8">
          <LegalContactSection
            title="Privacy Questions & Grievance Officer"
            description="If you have any questions regarding how your data is handled, wish to request data erasure, or need to contact our Grievance Officer, reach us directly below."
            subject="Privacy Policy Inquiry"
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
