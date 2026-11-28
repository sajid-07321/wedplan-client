import { ObjectId } from "mongodb"
import { mongoDb } from "@/lib/auth"
import {
  PREMIUM_PRICE_USD,
  type PaymentRecord,
  type PaymentStatus,
  type VendorPlan,
  type VendorSubscription,
} from "@/app/types/subscription"

import "server-only"

import Stripe from "stripe"

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string)
/**
 * Vendor plan state, payment history, and the activation write.
 *
 * Plan state lives on the better-auth `user` document (`subscriptionPlan`,
 * `subscriptionCurrentPeriodEnd`) so a session lookup is enough to badge the
 * portal. Payments are appended to a `payments` collection for the history
 * table, keyed by the Stripe checkout session id so re-opening the success
 * page can never record the same charge twice.
 *
 * Server-only: uses the shared Mongo client.
 */

/** How long one payment keeps Premium active. */
const PREMIUM_PERIOD_DAYS = 30

function toMongoId(userId: string): ObjectId | null {
  return ObjectId.isValid(userId) ? new ObjectId(userId) : null
}

function readDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  if (typeof value === "string") {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return null
}

function logFailure(context: string, err: unknown) {
  console.error(
    `[subscriptions] ${context}:`,
    err instanceof Error ? err.message : err
  )
}

export type VendorPlanState = {
  plan: VendorPlan
  currentPeriodEnd: Date | null
}

/**
 * Reads the vendor's plan from the user document. A Premium period that has
 * already lapsed reads as Free, so an expired subscription cannot keep the
 * unlimited-services benefit.
 */
export async function getVendorPlanState(
  userId: string
): Promise<VendorPlanState> {
  const _id = toMongoId(userId)
  if (!_id) return { plan: "free", currentPeriodEnd: null }

  try {
    const doc = await mongoDb.collection("user").findOne({ _id })
    if (!doc) return { plan: "free", currentPeriodEnd: null }

    const record = doc as Record<string, unknown>
    const currentPeriodEnd = readDate(record.subscriptionCurrentPeriodEnd)

    if (record.subscriptionPlan !== "premium") {
      return { plan: "free", currentPeriodEnd }
    }

    if (currentPeriodEnd && currentPeriodEnd.getTime() <= Date.now()) {
      return { plan: "free", currentPeriodEnd }
    }

    return { plan: "premium", currentPeriodEnd }
  } catch (err) {
    logFailure("plan lookup failed", err)
    return { plan: "free", currentPeriodEnd: null }
  }
}

export async function getVendorPlan(userId: string): Promise<VendorPlan> {
  return (await getVendorPlanState(userId)).plan
}

/** Services that count toward the Free plan's active-service limit. */
export async function countActiveVendorServices(
  vendorId: string
): Promise<number> {
  try {
    return await mongoDb.collection("services").countDocuments({
      vendorId,
      isActive: { $ne: false },
      status: { $ne: "rejected" },
    })
  } catch (err) {
    logFailure("active-service count failed", err)
    return 0
  }
}

/** Every service the vendor has ever published, paused ones included. */
export async function countVendorServices(vendorId: string): Promise<number> {
  try {
    return await mongoDb.collection("services").countDocuments({ vendorId })
  } catch (err) {
    logFailure("service count failed", err)
    return 0
  }
}

function toPaymentRecord(raw: unknown): PaymentRecord | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null

  const record = raw as Record<string, unknown>
  const id =
    record._id instanceof ObjectId
      ? record._id.toHexString()
      : typeof record._id === "string"
        ? record._id
        : ""

  const amount =
    typeof record.amount === "number" && Number.isFinite(record.amount)
      ? record.amount
      : null
  const date = readDate(record.date ?? record.createdAt)

  if (!id || amount === null || !date) return null

  const status: PaymentStatus =
    record.status === "Cancelled" || record.status === "Pending"
      ? record.status
      : "Completed"

  return { id, plan: "Premium", amount, status, date: date.toISOString() }
}

async function listPayments(userId: string): Promise<PaymentRecord[]> {
  try {
    const docs = await mongoDb
      .collection("payments")
      .find({ userId })
      .sort({ date: -1 })
      .limit(20)
      .toArray()

    return docs
      .map(toPaymentRecord)
      .filter((item): item is PaymentRecord => item !== null)
  } catch (err) {
    logFailure("payment history lookup failed", err)
    return []
  }
}

/** The most recent recorded payment, used by the success screen. */
export async function getLatestPayment(
  userId: string
): Promise<PaymentRecord | null> {
  try {
    const doc = await mongoDb
      .collection("payments")
      .findOne({ userId }, { sort: { date: -1 } })

    return doc ? toPaymentRecord(doc) : null
  } catch (err) {
    logFailure("latest payment lookup failed", err)
    return null
  }
}

/** One payment by its Stripe checkout session id. */
export async function getPaymentBySession(
  userId: string,
  stripeSessionId: string
): Promise<PaymentRecord | null> {
  try {
    const doc = await mongoDb
      .collection("payments")
      .findOne({ userId, stripeSessionId })

    return doc ? toPaymentRecord(doc) : null
  } catch (err) {
    logFailure("payment lookup failed", err)
    return null
  }
}

/** Everything the subscription screen renders, in one round of queries. */
export async function getVendorSubscription(
  userId: string
): Promise<VendorSubscription> {
  const [state, activeServices, payments] = await Promise.all([
    getVendorPlanState(userId),
    countActiveVendorServices(userId),
    listPayments(userId),
  ])

  return {
    plan: state.plan,
    activeServices,
    currentPeriodEnd: state.currentPeriodEnd?.toISOString() ?? null,
    payments,
  }
}

export type ActivationDetails = {
  stripeSessionId: string
  amount: number
  date: Date
  stripeCustomerId?: string | null
  stripeSubscriptionId?: string | null
  periodEnd?: Date | null
}

/**
 * Turns Premium on and records the charge. Idempotent per checkout session:
 * loading the success page twice neither extends the period nor duplicates
 * the payment-history row.
 */
export async function activatePremium(
  userId: string,
  details: ActivationDetails
): Promise<boolean> {
  const _id = toMongoId(userId)
  if (!_id) return false

  try {
    const existing = await mongoDb
      .collection("payments")
      .findOne({ stripeSessionId: details.stripeSessionId })

    if (existing) return true

    const now = new Date()
    const periodEnd =
      details.periodEnd ??
      new Date(now.getTime() + PREMIUM_PERIOD_DAYS * 24 * 60 * 60 * 1000)

    const result = await mongoDb.collection("user").updateOne(
      { _id },
      {
        $set: {
          subscriptionPlan: "premium",
          subscriptionStatus: "active",
          subscriptionCurrentPeriodEnd: periodEnd,
          ...(details.stripeCustomerId
            ? { stripeCustomerId: details.stripeCustomerId }
            : {}),
          ...(details.stripeSubscriptionId
            ? { stripeSubscriptionId: details.stripeSubscriptionId }
            : {}),
          updatedAt: now,
        },
      }
    )

    if (result.matchedCount === 0) return false

    await mongoDb.collection("payments").updateOne(
      { stripeSessionId: details.stripeSessionId },
      {
        $setOnInsert: {
          userId,
          plan: "Premium",
          amount: details.amount || PREMIUM_PRICE_USD,
          status: "Completed" satisfies PaymentStatus,
          date: details.date,
          stripeSessionId: details.stripeSessionId,
          stripeCustomerId: details.stripeCustomerId ?? null,
          stripeSubscriptionId: details.stripeSubscriptionId ?? null,
          createdAt: now,
        },
      },
      { upsert: true }
    )

    // Premium benefits visible on the marketplace: the vendor badge and
    // featured placement are read from the service documents.
    await mongoDb
      .collection("services")
      .updateMany(
        { vendorId: userId },
        { $set: { vendorType: "Premium Vendor", featuredPartner: true } }
      )

    return true
  } catch (err) {
    logFailure("premium activation failed", err)
    return false
  }
}

export async function syncPremiumSubscription(
  userId: string,
  details: {
    periodEnd: Date | null
    stripeCustomerId?: string | null
    stripeSubscriptionId?: string | null
  }
): Promise<boolean> {
  const _id = toMongoId(userId)
  if (!_id) return false

  const now = new Date()
  const periodEnd =
    details.periodEnd && details.periodEnd.getTime() > now.getTime()
      ? details.periodEnd
      : null

  try {
    const result = await mongoDb.collection("user").updateOne(
      { _id },
      {
        $set: {
          subscriptionPlan: "premium",
          subscriptionStatus: "active",
          subscriptionCurrentPeriodEnd: periodEnd,
          ...(details.stripeCustomerId
            ? { stripeCustomerId: details.stripeCustomerId }
            : {}),
          ...(details.stripeSubscriptionId
            ? { stripeSubscriptionId: details.stripeSubscriptionId }
            : {}),
          updatedAt: now,
        },
      }
    )
    if (result.matchedCount === 0) return false

    await mongoDb
      .collection("services")
      .updateMany(
        { vendorId: userId },
        { $set: { vendorType: "Premium Vendor", featuredPartner: true } }
      )
    return true
  } catch (err) {
    logFailure("subscription sync failed", err)
    return false
  }
}

export async function deactivatePremium(userId: string): Promise<boolean> {
  const _id = toMongoId(userId)
  if (!_id) return false

  try {
    const result = await mongoDb.collection("user").updateOne(
      { _id },
      {
        $set: {
          subscriptionPlan: "free",
          subscriptionStatus: "canceled",
          subscriptionCurrentPeriodEnd: null,
          updatedAt: new Date(),
        },
      }
    )
    if (result.matchedCount === 0) return false

    await mongoDb
      .collection("services")
      .updateMany(
        { vendorId: userId },
        { $set: { vendorType: "Verified Vendor", featuredPartner: false } }
      )
    return true
  } catch (err) {
    logFailure("premium deactivation failed", err)
    return false
  }
}
