import type { SubscriptionCheckoutApiResponse } from "@/app/types/subscription"
import { getVendorSubscription } from "@/lib/subscriptions"
import { createPremiumCheckoutSession, isStripeConfigured } from "@/lib/stripe"
import { getAppRole, getSession } from "@/lib/session"

/**
 * POST /api/subscription/checkout
 *
 * Starts a Premium upgrade and returns the hosted Stripe Checkout URL.
 */

function appOrigin(request: Request): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim()

  const origin = configured || new URL(request.url).origin
  return origin.replace(/\/+$/, "")
}

export async function POST(request: Request): Promise<Response> {
  const session = await getSession()
  if (!session) {
    return Response.json(
      { success: false, message: "You must be signed in to upgrade." },
      { status: 401 }
    )
  }

  if (getAppRole(session.user) !== "vendor") {
    return Response.json(
      { success: false, message: "Only vendor accounts can upgrade." },
      { status: 403 }
    )
  }

  const subscription = await getVendorSubscription(session.user.id)
  if (subscription.plan === "premium") {
    return Response.json(
      { success: false, message: "You are already on the Premium plan." },
      { status: 409 }
    )
  }

  const origin = appOrigin(request)

  if (!isStripeConfigured()) {
    return Response.json(
      {
        success: false,
        message:
          "Stripe Checkout is not configured. Set STRIPE_SECRET_KEY and STRIPE_PRICE_ID on the server.",
      },
      { status: 503 }
    )
  }

  try {
    const checkout = await createPremiumCheckoutSession({
      userId: session.user.id,
      email: session.user.email,
      successUrl: `${origin}/dashboard/vendor/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/dashboard/vendor/subscription?checkout=cancelled`,
    })

    const body: SubscriptionCheckoutApiResponse = {
      success: true,
      message: "Redirecting to Stripe...",
      url: checkout.url,
    }
    return Response.json(body, { status: 200 })
  } catch {
    return Response.json(
      {
        success: false,
        message:
          "We could not start the checkout. Please try again in a moment.",
      },
      { status: 502 }
    )
  }
}
