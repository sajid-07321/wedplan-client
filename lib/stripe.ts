/**
 * Minimal Stripe Checkout client.
 *
 * The app does not ship the Stripe SDK — three form-encoded calls are all the
 * subscription flow needs, so they are made against the REST API with fetch.
 * The secret key never leaves the server.
 *
 * Server-only.
 */

const STRIPE_API = "https://api.stripe.com/v1"
const STRIPE_TIMEOUT_MS = 10_000

export type StripeCheckoutSession = {
  id: string
  url: string | null
  status: string | null
  payment_status: string | null
  amount_total: number | null
  created: number | null
  customer: string | null
  subscription: string | null
  client_reference_id: string | null
  metadata: Record<string, string> | null
}

export type StripeSubscription = {
  id: string
  customer: string | null
  status: string | null
  current_period_end: number | null
  cancel_at_period_end: boolean
  metadata: Record<string, string> | null
}

export function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_PRICE_ID?.trim()
  )
}

function stripeHeaders(): Record<string, string> {
  const secret = process.env.STRIPE_SECRET_KEY?.trim() ?? ""
  return {
    Authorization: `Basic ${Buffer.from(`${secret}:`).toString("base64")}`,
    "Content-Type": "application/x-www-form-urlencoded",
  }
}

function readSession(raw: unknown): StripeCheckoutSession | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null

  const record = raw as Record<string, unknown>
  if (typeof record.id !== "string") return null

  const metadata =
    typeof record.metadata === "object" &&
    record.metadata !== null &&
    !Array.isArray(record.metadata)
      ? Object.fromEntries(
          Object.entries(record.metadata as Record<string, unknown>).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string"
          )
        )
      : null

  return {
    id: record.id,
    url: typeof record.url === "string" ? record.url : null,
    status: typeof record.status === "string" ? record.status : null,
    payment_status:
      typeof record.payment_status === "string" ? record.payment_status : null,
    amount_total:
      typeof record.amount_total === "number" ? record.amount_total : null,
    created: typeof record.created === "number" ? record.created : null,
    customer: typeof record.customer === "string" ? record.customer : null,
    subscription:
      typeof record.subscription === "string" ? record.subscription : null,
    client_reference_id:
      typeof record.client_reference_id === "string"
        ? record.client_reference_id
        : null,
    metadata,
  }
}

type CreateCheckoutInput = {
  userId: string
  email?: string | null
  successUrl: string
  cancelUrl: string
}

/**
 * Creates a recurring $29/month Checkout Session and returns its hosted URL.
 * Throws a generic error on any Stripe failure; details stay in the server log.
 */
export async function createPremiumCheckoutSession({
  userId,
  email,
  successUrl,
  cancelUrl,
}: CreateCheckoutInput): Promise<{ id: string; url: string }> {
  const priceId = process.env.STRIPE_PRICE_ID?.trim()
  if (!priceId) throw new Error("Stripe is not configured.")

  const params = new URLSearchParams()
  params.set("mode", "subscription")
  params.set("line_items[0][price]", priceId)
  params.set("line_items[0][quantity]", "1")
  params.set("success_url", successUrl)
  params.set("cancel_url", cancelUrl)
  params.set("client_reference_id", userId)
  params.set("metadata[userId]", userId)
  params.set("allow_promotion_codes", "true")
  if (email) params.set("customer_email", email)

  let response: Response
  try {
    response = await fetch(`${STRIPE_API}/checkout/sessions`, {
      method: "POST",
      headers: stripeHeaders(),
      body: params,
      signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS),
      cache: "no-store",
    })
  } catch (err) {
    console.error(
      "[stripe] checkout request failed:",
      err instanceof Error ? err.message : err
    )
    throw new Error("Could not reach the payment provider.")
  }

  if (!response.ok) {
    console.error(`[stripe] checkout responded ${response.status}.`)
    throw new Error("The payment provider rejected the checkout request.")
  }

  const session = readSession(await response.json())
  if (!session?.url) {
    console.error("[stripe] checkout response had no hosted URL.")
    throw new Error("The payment provider did not return a checkout URL.")
  }

  return { id: session.id, url: session.url }
}

/** Re-reads a completed session so the success page can verify it. */
export async function retrieveCheckoutSession(
  sessionId: string
): Promise<StripeCheckoutSession | null> {
  let response: Response
  try {
    response = await fetch(
      `${STRIPE_API}/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: stripeHeaders(),
        signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS),
        cache: "no-store",
      }
    )
  } catch (err) {
    console.error(
      "[stripe] session lookup failed:",
      err instanceof Error ? err.message : err
    )
    return null
  }

  if (!response.ok) {
    console.error(`[stripe] session lookup responded ${response.status}.`)
    return null
  }

  return readSession(await response.json())
}

export async function retrieveSubscription(
  subscriptionId: string
): Promise<StripeSubscription | null> {
  let response: Response
  try {
    response = await fetch(
      `${STRIPE_API}/subscriptions/${encodeURIComponent(subscriptionId)}`,
      {
        headers: stripeHeaders(),
        signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS),
        cache: "no-store",
      }
    )
  } catch (err) {
    console.error(
      "[stripe] subscription lookup failed:",
      err instanceof Error ? err.message : err
    )
    return null
  }

  if (!response.ok) {
    console.error(`[stripe] subscription lookup responded ${response.status}.`)
    return null
  }

  const raw = (await response.json()) as Record<string, unknown>
  if (typeof raw.id !== "string") return null

  const metadata =
    typeof raw.metadata === "object" &&
    raw.metadata !== null &&
    !Array.isArray(raw.metadata)
      ? Object.fromEntries(
          Object.entries(raw.metadata as Record<string, unknown>).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string"
          )
        )
      : null

  return {
    id: raw.id,
    customer: typeof raw.customer === "string" ? raw.customer : null,
    status: typeof raw.status === "string" ? raw.status : null,
    current_period_end:
      typeof raw.current_period_end === "number"
        ? raw.current_period_end
        : null,
    cancel_at_period_end: raw.cancel_at_period_end === true,
    metadata,
  }
}

export async function createBillingPortalSession({
  customerId,
  returnUrl,
}: {
  customerId: string
  returnUrl: string
}): Promise<{ url: string }> {
  const params = new URLSearchParams()
  params.set("customer", customerId)
  params.set("return_url", returnUrl)

  let response: Response
  try {
    response = await fetch(`${STRIPE_API}/billing_portal/sessions`, {
      method: "POST",
      headers: stripeHeaders(),
      body: params,
      signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS),
      cache: "no-store",
    })
  } catch (err) {
    console.error(
      "[stripe] billing portal request failed:",
      err instanceof Error ? err.message : err
    )
    throw new Error("Could not open Stripe Billing.")
  }

  if (!response.ok) {
    console.error(`[stripe] billing portal responded ${response.status}.`)
    throw new Error("Stripe could not open the billing portal.")
  }

  const raw = (await response.json()) as { url?: unknown }
  if (typeof raw.url !== "string") {
    throw new Error("Stripe did not return a billing portal URL.")
  }

  return { url: raw.url }
}
