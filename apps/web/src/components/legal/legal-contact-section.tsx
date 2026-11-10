import React from "react"
import { Phone, Mail, Clock, MapPin, ShieldCheck, MessageCircle } from "lucide-react"

export const CONTACT_INFO = {
  phone: "+91 97892 54680",
  rawPhone: "+919789254680",
  whatsappNumber: "919789254680",
  email: "sriashtalakshmimatrimony@gmail.com",
  organization: "Sri Astalakshmi Groups",
  address: "Chennai, Tamil Nadu, India",
  hours: "10:00 AM – 6:00 PM IST, Monday – Saturday (excluding public holidays)",
  turnaround: "Acknowledged within 24 hours · Resolved within 5–7 business days",
} as const

interface LegalContactSectionProps {
  title?: string
  description?: string
  className?: string
  subject?: string
}

export function LegalContactSection({
  title = "Contact Sri Astalakshmi Groups",
  description = "Have questions regarding our Terms, Privacy, or Refunds? Reach out to our dedicated support and grievance team.",
  className = "",
  subject = "Astalakshimi Matrimony Inquiry",
}: LegalContactSectionProps) {
  const whatsappUrl = `https://wa.me/${CONTACT_INFO.whatsappNumber}?text=${encodeURIComponent(
    `Hello, I have an inquiry regarding Sri Astalakshmi Matrimony (${subject})`
  )}`
  const mailtoUrl = `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent(subject)}`

  return (
    <section
      aria-label="Contact Information"
      className={`rounded-2xl border border-secondary/30 bg-card p-6 sm:p-8 shadow-sm ${className}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[0.7rem] font-bold uppercase tracking-[0.2em] text-secondary">
            Get in touch
          </span>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-foreground">
            {title}
          </h2>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-secondary/20 bg-secondary/10 px-3 py-1 text-xs font-medium text-secondary">
          <ShieldCheck className="h-4 w-4 text-secondary" />
          <span>Official Support & Grievance Desk</span>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>

      {/* Grid of Contact Options */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {/* Call Option */}
        <div className="flex flex-col justify-between rounded-xl border border-border/70 bg-background/80 p-4 transition-all hover:border-secondary/50">
          <div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Phone className="h-5 w-5" />
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Call Support
            </p>
            <p className="mt-1 font-semibold text-foreground">
              {CONTACT_INFO.phone}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Direct voice assistance
            </p>
          </div>
          <a
            href={`tel:${CONTACT_INFO.rawPhone}`}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Call Now</span>
          </a>
        </div>

        {/* WhatsApp Option */}
        <div className="flex flex-col justify-between rounded-xl border border-border/70 bg-background/80 p-4 transition-all hover:border-emerald-500/50">
          <div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <MessageCircle className="h-5 w-5" />
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              WhatsApp Chat
            </p>
            <p className="mt-1 font-semibold text-foreground">
              {CONTACT_INFO.phone}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Instant message & document support
            </p>
          </div>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Chat on WhatsApp</span>
          </a>
        </div>

        {/* Email Option */}
        <div className="flex flex-col justify-between rounded-xl border border-border/70 bg-background/80 p-4 transition-all hover:border-secondary/50">
          <div>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
              <Mail className="h-5 w-5" />
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Official Email
            </p>
            <p className="mt-1 font-semibold text-foreground break-all text-xs sm:text-sm">
              {CONTACT_INFO.email}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Support, billing & grievances
            </p>
          </div>
          <a
            href={mailtoUrl}
            className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-secondary/40 bg-secondary/15 px-3 py-2 text-xs font-semibold text-secondary-foreground hover:bg-secondary/25 transition-colors"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Send Email</span>
          </a>
        </div>
      </div>

      {/* Hours and Address Footer info */}
      <div className="mt-6 border-t border-border/60 pt-4 text-xs text-muted-foreground flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>{CONTACT_INFO.hours}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>{CONTACT_INFO.organization} · {CONTACT_INFO.address}</span>
        </div>
      </div>
    </section>
  )
}

