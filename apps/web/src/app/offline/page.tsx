import Link from "next/link"

export const metadata = {
  title: "You're offline | Astalakshimi Matrimony",
}

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <p className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-secondary">Connection</p>
      <h1 className="font-serif text-3xl font-semibold text-foreground sm:text-4xl">You&apos;re offline</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        Check your internet connection and try again. Your account and matches are safe — everything
        loads as soon as you&apos;re back online.
      </p>
      <Link
        href="/home"
        className="mt-2 inline-block rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
      >
        Try again
      </Link>
    </main>
  )
}
