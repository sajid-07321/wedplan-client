/**
 * Vendor subscription types shared by the subscription screen, the checkout
 * routes, and the server-side helpers.
 */

/** A Free vendor may keep this many services active at once. */
export const FREE_ACTIVE_SERVICE_LIMIT = 3

/** Monthly price of the Premium plan, in US dollars. */
export const PREMIUM_PRICE_USD = 29

export type VendorPlan = "free" | "premium"

export type PaymentStatus = "Completed" | "Cancelled" | "Pending"

export type PaymentRecord = {
  id: string
  plan: "Premium"
  amount: number
  status: PaymentStatus
  /** ISO timestamp. */
  date: string
}

export type VendorSubscription = {
  plan: VendorPlan
  /** Active services the vendor currently has, used for the Free plan meter. */
  activeServices: number
  /** ISO timestamp for the end of the paid period, when on Premium. */
  currentPeriodEnd: string | null
  payments: PaymentRecord[]
}

/** POST /api/subscription/checkout */
export type SubscriptionCheckoutApiResponse =
  | { success: true; message: string; url: string }
  | { success: false; message: string }
