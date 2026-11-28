import { createHmac, timingSafeEqual } from "node:crypto"
import { ObjectId } from "mongodb"
import { mongoDb } from "@/lib/auth"
import {
  activatePremium,
  deactivatePremium,
  syncPremiumSubscription,
} from "@/lib/subscriptions"
import { PREMIUM_PRICE_USD } from "@/app/types/subscription"
import { retrieveSubscription } from "@/lib/stripe"

export const runtime = "nodejs"

type StripeEvent = {
  id: string
  type: string
  data: { object: Record<string, unknown> }
}

function verifyWebhookSignature(
  payload: string,
  signatureHeader: string,
  secret: string
): boolean {
  let timestamp = ""
  const signatures: string[] = []
  for (const item of signatureHeader.split(",")) {
    const [key, value] = item.trim().split("=", 2)
    if (key === "t" && value) timestamp = value
    if (key === "v1" && value) signatures.push(value)
  }

  if (!timestamp || signatures.length === 0) return false

  const age = Math.floor(Date.now() / 1000) - Number(timestamp)
  if (!Number.isFinite(age) || age < -300 || age > 300) return false

  const actual = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest()
  return signatures.some((signature) => {
    const provided = Buffer.from(signature, "hex")
    return (
      provided.length === actual.length && timingSafeEqual(provided, actual)
    )
  })
}

async function findUserId(
  metadata: Record<string, unknown> | null,
  customerId: unknown,
  subscriptionId: unknown
): Promise<string | null> {
  if (typeof metadata?.userId === "string" && metadata.userId) {
    return metadata.userId
  }

  const clauses: object[] = []
  if (typeof customerId === "string") {
    clauses.push({ stripeCustomerId: customerId })
  }
  if (typeof subscriptionId === "string") {
    clauses.push({ stripeSubscriptionId: subscriptionId })
  }
  if (clauses.length === 0) return null

  const user = await mongoDb.collection("user").findOne({ $or: clauses })
  return user ? String(user._id) : null
}

function readMetadata(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null
  }
  return value as Record<string, unknown>
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  if (!secret) {
    console.error("[stripe webhook] STRIPE_WEBHOOK_SECRET is not configured.")
    return Response.json(
      { success: false, message: "Webhook is not configured." },
      { status: 503 }
    )
  }

  const payload = await request.text()
  const signature = request.headers.get("stripe-signature") ?? ""
  if (!verifyWebhookSignature(payload, signature, secret)) {
    return Response.json(
      { success: false, message: "Invalid Stripe signature." },
      { status: 400 }
    )
  }

  let event: StripeEvent
  try {
    event = JSON.parse(payload) as StripeEvent
  } catch {
    return Response.json(
      { success: false, message: "Invalid event payload." },
      { status: 400 }
    )
  }

  const record = event.data?.object
  if (!record) {
    return Response.json({ received: true })
  }

  try {
    if (event.type === "checkout.session.completed") {
      const metadata = readMetadata(record.metadata)
      const ownerId =
        typeof metadata?.userId === "string"
          ? metadata.userId
          : typeof record.client_reference_id === "string"
            ? record.client_reference_id
            : null
      if (!ownerId || !ObjectId.isValid(ownerId)) {
        return Response.json({ received: true })
      }

      const subscriptionId =
        typeof record.subscription === "string" ? record.subscription : null
      let periodEnd: Date | null = null
      if (subscriptionId) {
        const subscription = await retrieveSubscription(subscriptionId)
        if (subscription?.current_period_end) {
          periodEnd = new Date(subscription.current_period_end * 1000)
        }
      }

      await activatePremium(ownerId, {
        stripeSessionId:
          typeof record.id === "string" ? record.id : `event_${event.id}`,
        amount:
          typeof record.amount_total === "number"
            ? record.amount_total / 100
            : PREMIUM_PRICE_USD,
        date:
          typeof record.created === "number"
            ? new Date(record.created * 1000)
            : new Date(),
        stripeCustomerId:
          typeof record.customer === "string" ? record.customer : null,
        stripeSubscriptionId: subscriptionId,
        periodEnd,
      })
    }

    if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const metadata = readMetadata(record.metadata)
      const subscriptionId = typeof record.id === "string" ? record.id : null
      const customerId =
        typeof record.customer === "string" ? record.customer : null
      const ownerId = await findUserId(metadata, customerId, subscriptionId)
      if (!ownerId) return Response.json({ received: true })

      const status = typeof record.status === "string" ? record.status : null

      if (
        event.type === "customer.subscription.deleted" ||
        status === "canceled" ||
        status === "unpaid"
      ) {
        await deactivatePremium(ownerId)
      } else if (status === "active" || status === "trialing") {
        const periodEnd =
          typeof record.current_period_end === "number"
            ? new Date(record.current_period_end * 1000)
            : null
        await syncPremiumSubscription(ownerId, {
          periodEnd,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subscriptionId,
        })
      }
    }
  } catch (err) {
    console.error(
      "[stripe webhook] event processing failed:",
      err instanceof Error ? err.message : err
    )
    return Response.json(
      { success: false, message: "Webhook could not be processed." },
      { status: 500 }
    )
  }

  return Response.json({ received: true })
}
