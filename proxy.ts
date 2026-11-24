import { getSessionCookie } from "better-auth/cookies"
import { NextResponse, type NextRequest } from "next/server"

// Cheap cookie-presence check so unauthenticated requests never reach the
// dashboard, or a service's detail page (which only signed-in couples may
// open). The pages re-validate the session server-side afterwards, so an
// expired cookie still bounces to sign-in from the page itself.
export function proxy(request: NextRequest) {
  if (!isProtectedPath(request.nextUrl.pathname)) {
    return NextResponse.next()
  }

  if (!getSessionCookie(request)) {
    const signInUrl = new URL("/sign-in", request.url)
    signInUrl.searchParams.set(
      "callbackURL",
      request.nextUrl.pathname + request.nextUrl.search
    )
    return NextResponse.redirect(signInUrl)
  }

  return NextResponse.next()
}

/**
 * `/dashboard/*` is always private. `/services/<id>` is the gated detail
 * page — but the browse grid at `/services` stays public, so the pattern
 * only matches when exactly one segment follows the prefix.
 */
function isProtectedPath(pathname: string) {
  if (pathname.startsWith("/dashboard/")) return true
  return /^\/services\/[^/]+$/.test(pathname)
}

export const config = {
  matcher: ["/dashboard/:path*", "/services/:path*"],
}
