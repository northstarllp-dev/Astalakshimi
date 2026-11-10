"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useProfileQuery, useSaveSettingsMutation, useSettingsQuery } from "@/hooks/queries"
import { AlertCircle, ArrowLeft, CheckCircle2, Clock3, LogOut, ShieldCheck } from "lucide-react"
import { cn } from "@/lib/utils"

type UserSettings = any;

export default function SettingsPage() {
  const { data: settings } = useSettingsQuery()
  const { data: profile } = useProfileQuery()
  const saveMutation = useSaveSettingsMutation()
  const phone = profile?.phone || ""

  const update = (partial: Partial<UserSettings>) => {
    if (!settings) return
    // Send only the changed fields — never the full row (id/userId/timestamps).
    saveMutation.mutate(partial)
  }

  if (!settings) {
    return <main className="px-4 py-10 text-center text-sm text-muted-foreground">Loading…</main>
  }

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-3 py-5 sm:px-4 md:py-8">
      <div className="flex items-center gap-3">
        <Link
          href="/profile"
          className="tap-target inline-flex items-center justify-center rounded-full border border-border bg-card"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="font-serif text-2xl font-bold">Settings</h1>
          <p className="text-sm text-muted-foreground">Privacy, visibility, and account</p>
        </div>
      </div>

      {/* Verification status */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-serif text-lg font-bold">Verification</h2>
        {profile?.verificationStatus === "rejected" ? (
          <div className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-destructive">Verification rejected</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {profile.rejectionReason || "Your verification documents could not be approved."}
              </p>
              <Link href="/profile/verify" className="mt-2 inline-block">
                <Button size="sm" className="h-8 rounded-md">Re-upload selfie / ID</Button>
              </Link>
            </div>
          </div>
        ) : profile?.verificationStatus === "pending" ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#e8d4a8] bg-[#fff8ef] px-3 py-3">
            <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#8a6a12]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Verification under review</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                You&apos;ll see an update here once staff finish the review.
              </p>
            </div>
          </div>
        ) : profile?.verificationStatus === "verified" ? (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/20 px-3 py-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Profile verified</p>
              <p className="mt-0.5 text-sm text-muted-foreground">Your photos and ID passed review.</p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/20 px-3 py-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Not verified yet</p>
              <p className="mt-0.5 text-sm text-muted-foreground">Verify your identity to appear higher in search.</p>
              <Link href="/profile/verify" className="mt-2 inline-block">
                <Button size="sm" className="h-8 rounded-md">Get verified</Button>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Profile visibility */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-serif text-lg font-bold">Profile visibility</h2>
        <div className="space-y-2">
          <Label className="text-sm font-medium">Who can see your profile</Label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "Visible to all"],
                ["premium", "Premium members only"],
                ["hidden", "Hidden (pause)"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => update({ profileVisibility: value })}
                className={cn(
                  "h-9 rounded-full px-3.5 text-sm font-semibold",
                  settings.profileVisibility === value
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-muted/40 text-muted-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {settings.profileVisibility === "hidden" && (
            <p className="text-xs text-amber-600">Your profile is paused  it won't appear in any search results.</p>
          )}
        </div>
      </section>

      {/* Photo blur control */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-serif text-lg font-bold">Photo blur control</h2>
        <p className="text-sm text-muted-foreground">Applies globally to all your photos.</p>
        <div className="space-y-2">
          <Label className="text-sm font-medium">Photo visibility</Label>
          <Select value={settings.photoBlur} onValueChange={(v) => update({ photoBlur: v as UserSettings["photoBlur"] })}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="always">Always blurred</SelectItem>
              <SelectItem value="when_not_connected">Unblur after mutual interest</SelectItem>
              <SelectItem value="never">Always visible</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* Show last seen */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-serif text-lg font-bold">Activity</h2>
        <Toggle
          label="Show last seen"
          hint="Show your last active time to matches"
          checked={settings.showLastSeen}
          onChange={(v) => update({ showLastSeen: v })}
        />
      </section>

      {/* Notifications */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-serif text-lg font-bold">Notifications</h2>
        <Toggle label="Email alerts" checked={settings.notifyEmail} onChange={(v) => update({ notifyEmail: v })} />
        <Toggle label="SMS alerts" checked={settings.notifySms} onChange={(v) => update({ notifySms: v })} />
        <Toggle label="Push notifications" checked={settings.notifyPush} onChange={(v) => update({ notifyPush: v })} />
      </section>

      {/* Account */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-serif text-lg font-bold">Account</h2>
        <div>
          <p className="text-sm text-muted-foreground">Phone</p>
          <p className="font-medium">{phone ? `+91 ${phone}` : "Not set"}</p>
        </div>
        <Button
          variant="outline"
          className="w-full"
          onClick={async () => {
            sessionStorage.clear()
            localStorage.clear()
            
            // Clear backend cookies
            try {
              const { apiClient } = await import("@/lib/api-client")
              await apiClient.auth.logout()
            } catch (err) {}

            // Hard reload to destroy React Query cache and application state
            window.location.href = "/login"
          }}
        >
          <LogOut className="mr-2 h-4 w-4" /> Log out (demo)
        </Button>
      </section>

      <Link href="/profile/edit#preferences" className="block">
        <Button variant="outline" className="w-full">
          Edit partner preferences
        </Button>
      </Link>
    </main>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl bg-muted/50 px-3 py-3 text-left"
    >
      <div>
        <span className="text-sm font-medium">{label}</span>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <span
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-border"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5" : "translate-x-0.5"
          )}
        />
      </span>
    </button>
  )
}
