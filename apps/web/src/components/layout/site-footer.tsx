import Link from "next/link"
import { Logo } from "@/components/ui/logo"
import { TempleDivider } from "@/components/ui/temple-ornament"
import { Phone, Mail, MessageCircle } from "lucide-react"

const columns = [
  {
    title: "Browse",
    links: [
      { href: "/register", label: "By religion" },
      { href: "/register", label: "By mother tongue" },
      { href: "/register", label: "By city" },
      { href: "/register", label: "By profession" },
    ],
  },
  {
    title: "Need help?",
    links: [
      { href: "/support", label: "Member support" },
      { href: "/login", label: "Login help" },
      { href: "/register", label: "Create profile" },
      { href: "/plans", label: "Membership plans" },
    ],
  },
  {
    title: "Legal & Policies",
    links: [
      { href: "/terms", label: "Terms of Use" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/refund", label: "Refund Policy" },
      { href: "/#how", label: "How it works" },
      { href: "/#trust", label: "Safety & trust" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-secondary/25 bg-temple text-white">
      <div className="gold-rule opacity-70" />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {/* Company & Contact Column */}
        <div className="space-y-4">
          <Logo light />
          <p className="max-w-xs text-sm leading-relaxed text-white/70">
            South Indian-inspired design. Pan-India matchmaking for families who value community, privacy, and verified profiles.
          </p>
          
          <div className="space-y-2.5 rounded-xl border border-secondary/20 bg-black/20 p-3.5 text-sm text-white/80">
            <p className="font-semibold tracking-wide text-secondary text-xs uppercase">
              Sri Astalakshmi Groups
            </p>
            
            <div className="flex flex-col gap-2">
              {/* Phone + WhatsApp */}
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <a
                  href="tel:+919789254680"
                  className="inline-flex items-center gap-1.5 text-white/90 hover:text-white transition-colors"
                  title="Call Sri Astalakshmi Matrimony"
                >
                  <Phone className="h-3.5 w-3.5 text-secondary" />
                  <span>+91 97892 54680</span>
                </a>
                <span className="text-white/30">·</span>
                <a
                  href="https://wa.me/919789254680?text=Hello%2C%20I%20have%20an%20inquiry%20regarding%20Sri%20Astalakshmi%20Matrimony"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
                  title="Chat on WhatsApp"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>

              {/* Email */}
              <div>
                <a
                  href="mailto:sriashtalakshmimatrimony@gmail.com"
                  className="inline-flex items-center gap-1.5 break-all text-xs text-white/80 hover:text-white transition-colors"
                  title="Email Sri Astalakshmi Matrimony"
                >
                  <Mail className="h-3.5 w-3.5 text-secondary shrink-0" />
                  <span>sriashtalakshmimatrimony@gmail.com</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Link Columns */}
        {columns.map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 text-sm font-semibold tracking-wide text-secondary">{col.title}</h3>
            <ul className="space-y-2 text-sm text-white/65">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <TempleDivider className="mx-auto max-w-xs opacity-80" />

      {/* Bottom Legal Bar */}
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-center text-xs text-white/50 sm:flex-row sm:text-left">
        <p>© {new Date().getFullYear()} Sri Astalakshmi Groups. All rights reserved.</p>
        <div className="flex flex-wrap items-center justify-center gap-4 text-white/60">
          <Link href="/terms" className="hover:text-white transition-colors">
            Terms of Use
          </Link>
          <span>·</span>
          <Link href="/privacy" className="hover:text-white transition-colors">
            Privacy Policy
          </Link>
          <span>·</span>
          <Link href="/refund" className="hover:text-white transition-colors">
            Refund Policy
          </Link>
          <span>·</span>
          <Link href="/support" className="hover:text-white transition-colors">
            Support
          </Link>
        </div>
      </div>
    </footer>
  )
}
