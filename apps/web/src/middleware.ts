import { NextResponse, type NextRequest } from "next/server"

const AUTH_COOKIE = "astalakshimi.auth_token"
const HAS_PROFILE_COOKIE = "astalakshimi.has_profile"

/** Pages linked from the site footer/signup must stay reachable in every auth state. */
const PUBLIC_PATHS = new Set([
  "/terms",
  "/terms-of-use",
  "/privacy",
  "/privacy-policy",
  "/refund",
  "/refunds",
  "/refund-policy",
  "/support",
  "/offline",
])

/** Routes allowed while authenticated but before a profile exists. */
const ONBOARDING_ALLOWLIST = new Set(["/register", ...PUBLIC_PATHS])

export default async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/")

  if (isAdminRoute) {
    return NextResponse.next()
  }

  const token = req.cookies.get(AUTH_COOKIE)?.value
  const isLoggedIn = Boolean(token)
  const hasProfile = req.cookies.get(HAS_PROFILE_COOKIE)?.value === "1"

  const isApiAuthRoute = pathname.startsWith("/api/auth")
  if (isApiAuthRoute) {
    return NextResponse.next()
  }

  // Mid-onboarding: OTP done, profile not created yet — stay on /register only.
  if (isLoggedIn && !hasProfile) {
    if (ONBOARDING_ALLOWLIST.has(pathname)) {
      return NextResponse.next()
    }
    return NextResponse.redirect(new URL("/register", req.nextUrl))
  }

  // Fully enrolled users: keep them out of auth marketing entry points,
  // then allow the rest of the app (must return — do not fall into the logged-out branch).
  if (isLoggedIn && hasProfile) {
    if (pathname === "/login" || pathname === "/" || pathname === "/register") {
      return NextResponse.redirect(new URL("/home", req.nextUrl))
    }
    return NextResponse.next()
  }

  // Logged out — public entry points only; everything else → login.
  if (pathname === "/login" || pathname === "/" || pathname === "/register" || PUBLIC_PATHS.has(pathname)) {
    return NextResponse.next()
  }

  let callbackUrl = pathname
  if (req.nextUrl.search) {
    callbackUrl += req.nextUrl.search
  }
  const encodedCallbackUrl = encodeURIComponent(callbackUrl)
  return NextResponse.redirect(new URL(`/login?callbackUrl=${encodedCallbackUrl}`, req.nextUrl))
}

export const config = {
  // Run on Node instead of the edge runtime: the webpack dev bundle uses
  // eval-based source maps, which the edge runtime rejects ("Code generation
  // from strings disallowed"). This middleware only reads cookies and
  // redirects, so the Node runtime is sufficient.
  runtime: "nodejs",
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.png|manifest.webmanifest|sw.js|images/|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|woff2?)$).*)",
  ],
}
