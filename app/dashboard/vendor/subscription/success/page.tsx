import Link from "next/link"
import { CheckCircle2, Crown } from "lucide-react"
import { requireRole } from "@/lib/session"
import { activatePremium, getPaymentBySession } from "@/lib/subscriptions"
import {
  isStripeConfigured,
  retrieveCheckoutSession,
  retrieveSubscription,
} from "@/lib/stripe"
import { PREMIUM_PRICE_USD, type PaymentRecord } from "@/app/types/subscription"
import { PlanSync } from "./plan-sync"

type PageProps = {
  searchParams: Promise<{ session_id?: string }>
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

/**
 * Stripe's success_url. The session is re-read from Stripe and matched to the
 * signed-in vendor before Premium is switched on, so a guessed session id
 * cannot upgrade an unrelated account.
 */
const SubscriptionSuccessPage = async ({ searchParams }: PageProps) => {
  const session = await requireRole("vendor")
  const { session_id: checkoutSessionId } = await searchParams

  let payment: PaymentRecord | null = null
  let verificationError = ""

  if (!checkoutSessionId) {
    verificationError =
      "No Stripe Checkout session was provided. Start the upgrade again from the subscription page."
  } else if (!isStripeConfigured()) {
    verificationError =
      "Stripe payment verification is not configured. Please contact support."
  } else {
    const checkout = await retrieveCheckoutSession(checkoutSessionId)

    if (!checkout) {
      verificationError =
        "We could not verify your Stripe payment. If you were charged, please contact support."
    } else {
      const ownerId = checkout.metadata?.userId || checkout.client_reference_id

      if (ownerId && ownerId !== session.user.id) {
        verificationError = "This payment belongs to a different account."
      } else if (
        checkout.status !== "complete" ||
        (checkout.payment_status !== "paid" &&
          checkout.payment_status !== "no_payment_required")
      ) {
        verificationError =
          "Your payment is still processing. Refresh this page in a moment."
      } else {
        let periodEnd: Date | null = null
        if (checkout.subscription) {
          const subscription = await retrieveSubscription(checkout.subscription)
          if (subscription?.current_period_end) {
            periodEnd = new Date(subscription.current_period_end * 1000)
          }
        }

        const activated = await activatePremium(session.user.id, {
          stripeSessionId: checkout.id,
          amount:
            checkout.amount_total !== null
              ? checkout.amount_total / 100
              : PREMIUM_PRICE_USD,
          date: checkout.created
            ? new Date(checkout.created * 1000)
            : new Date(),
          stripeCustomerId: checkout.customer,
          stripeSubscriptionId: checkout.subscription,
          periodEnd,
        })

        if (!activated) {
          verificationError =
            "We could not activate Premium on your account. Please contact support."
        } else {
          payment = await getPaymentBySession(session.user.id, checkout.id)
        }
      }
    }
  }

  if (!payment || verificationError) {
    return (
      <div className="mx-auto max-w-lg py-10 sm:py-14">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-7 text-center sm:p-8">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#fdf6e3] text-[#c79a2e]">
            <Crown className="size-7" />
          </span>

          <h1 className="mt-5 font-serif text-2xl font-semibold text-[#f7f0e8]">
            We couldn&apos;t confirm your payment
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#9c8a80]">
            {verificationError ||
              "No completed payment was found for this account. Start the upgrade again from the subscription page."}
          </p>

          <Link
            href="/dashboard/vendor/subscription"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-[#8e2333] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
          >
            Back to Subscription
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg py-10 sm:py-14">
      <PlanSync />
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
        <div className="text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#e6f4ec] text-[#2f9e63] ring-8 ring-[#e6f4ec]/50">
            <CheckCircle2 className="size-7" />
          </span>

          <h1 className="mt-5 font-serif text-2xl font-semibold text-[#f7f0e8] sm:text-3xl">
            Welcome to WedPlan Premium!
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#9c8a80]">
            Your Stripe payment is verified, your transaction is recorded, and
            your Premium Vendor benefits are now active.
          </p>
        </div>

        <dl className="mt-6 divide-y divide-[#f2ece7] rounded-xl border border-[#ece5df] bg-[#fdfbf9] px-4">
          <div className="flex items-center justify-between gap-4 py-3 text-sm">
            <dt className="text-[#8a7f79]">Plan</dt>
            <dd className="flex items-center gap-1.5 font-medium text-[#2b1414]">
              <Crown className="size-3.5 text-[#c79a2e]" />
              Premium
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3 text-sm">
            <dt className="text-[#8a7f79]">Amount</dt>
            <dd className="font-medium text-[#2b1414]">
              ${payment.amount.toLocaleString("en-US")}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3 text-sm">
            <dt className="text-[#8a7f79]">Transaction Status</dt>
            <dd>
              <span className="inline-flex rounded-full bg-[#e6f4ec] px-2.5 py-0.5 text-[11px] font-semibold text-[#2f7d52] ring-1 ring-[#3f8f5f]/30">
                Completed
              </span>
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 py-3 text-sm">
            <dt className="text-[#8a7f79]">Date</dt>
            <dd className="font-medium text-[#2b1414]">
              {formatDate(payment.date)}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/dashboard/vendor/subscription"
            className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
          >
            View Subscription
          </Link>

          <Link
            href="/dashboard/vendor/services/new"
            className="inline-flex h-11 flex-1 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-5 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
          >
            Publish a Service
          </Link>
        </div>
      </div>
    </div>
  )
}

export default SubscriptionSuccessPage
