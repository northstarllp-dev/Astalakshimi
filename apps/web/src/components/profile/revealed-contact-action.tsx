"use client"

import * as React from "react"
import { Check, ChevronDown, Copy, Phone } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { formatPhone, getPhoneCallUrl, getWhatsAppUrl } from "@/lib/contact-actions"

export function WhatsAppIcon({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.63C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.64C9.36 7.64 9.17 7.64 9 7.65C8.8 7.66 8.54 7.73 8.32 7.97C8.1 8.21 7.48 8.79 7.48 9.97C7.48 11.15 8.34 12.29 8.46 12.45C8.58 12.61 10.15 15.04 12.56 16.08C14.56 16.95 14.97 16.77 15.41 16.73C15.85 16.69 16.83 16.15 17.03 15.58C17.23 15.01 17.23 14.52 17.17 14.42C17.11 14.32 16.96 14.26 16.74 14.15C16.52 14.04 15.44 13.51 15.24 13.44C15.04 13.37 14.9 13.33 14.76 13.55C14.62 13.77 14.22 14.24 14.1 14.38C13.98 14.52 13.86 14.54 13.64 14.43C13.42 14.32 12.71 14.09 11.87 13.34C11.22 12.75 10.78 12.03 10.65 11.81C10.53 11.59 10.64 11.47 10.75 11.36C10.85 11.26 10.97 11.1 11.08 10.97C11.19 10.84 11.23 10.75 11.3 10.6C11.37 10.46 11.33 10.33 11.28 10.22C11.22 10.11 10.78 9.03 10.6 8.59C10.42 8.16 10.24 8.22 10.1 8.21C9.97 8.2 9.82 8.2 9.67 8.2C9.53 8.2 9.53 7.64 9.53 7.64Z" />
    </svg>
  )
}

export type RevealedContactActionProps = {
  phone: string
  className?: string
  size?: "sm" | "default" | "lg"
  align?: "start" | "center" | "end"
  showChevron?: boolean
}

export function RevealedContactAction({
  phone,
  className,
  size = "default",
  align = "center",
  showChevron = true,
}: RevealedContactActionProps) {
  const [open, setOpen] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const formatted = formatPhone(phone)
  const callUrl = getPhoneCallUrl(phone)
  const waUrl = getWhatsAppUrl(phone)

  const handleCopy = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(phone)
      }
      setCopied(true)
      setTimeout(() => {
        setCopied(false)
        setOpen(false)
      }, 1200)
    } catch {
      // ignore clipboard error
    }
  }

  const sizeClasses = {
    sm: "text-xs px-2 py-0.5 gap-1",
    default: "text-sm px-2.5 py-1 gap-1.5",
    lg: "text-base px-3 py-1.5 gap-2",
  }[size]

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Contact number: ${formatted}. Click to choose Call or WhatsApp`}
          title="Click to call or WhatsApp"
          className={cn(
            "group inline-flex items-center rounded-lg font-mono font-semibold tracking-wide text-foreground transition",
            "hover:bg-primary/10 hover:text-primary focus:outline-hidden focus:ring-2 focus:ring-primary/40 cursor-pointer",
            sizeClasses,
            className
          )}
        >
          <span>{formatted}</span>
          {showChevron && (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:text-primary group-data-[state=open]:rotate-180" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-56 p-1.5">
        <DropdownMenuLabel className="px-2 py-1 text-[11px] font-normal text-muted-foreground">
          Contact options
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1" />
        <DropdownMenuItem asChild className="cursor-pointer">
          <a href={callUrl} className="flex items-center gap-2.5 font-medium">
            <Phone className="h-4 w-4 text-primary" />
            <span>Call now</span>
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 font-medium text-emerald-600 focus:bg-emerald-50 focus:text-emerald-700 dark:text-emerald-400 dark:focus:bg-emerald-950/40"
          >
            <WhatsAppIcon className="h-4 w-4 fill-emerald-600 dark:fill-emerald-400" />
            <span>Chat on WhatsApp</span>
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault()
            void handleCopy()
          }}
          className="cursor-pointer"
        >
          {copied ? (
            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="h-4 w-4 text-muted-foreground" />
          )}
          <span>{copied ? "Copied number!" : "Copy number"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
