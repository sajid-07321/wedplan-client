import { Check, Crown, Sparkles } from "lucide-react"
import { requireRole } from "@/lib/session"
import { getVendorSubscription } from "@/lib/subscriptions"
import {
  FREE_ACTIVE_SERVICE_LIMIT,
  PREMIUM_PRICE_USD,
  type PaymentStatus,
} from "@/app/types/subscription"
import { cn } from "@/lib/utils"
import { UpgradeButton } from "./upgrade-button"
import { ManageSubscriptionButton } from "./manage-button"

type PageProps = {
  searchParams: Promise<{ checkout?: string }>
}

function formatDate(value: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

const paymentStatusStyles: Record<PaymentStatus, string> = {
  Completed: "bg-[#e6f4ec] text-[#2f7d52] ring-[#3f8f5f]/30",
  Cancelled: "bg-[#fdecec] text-[#b12c2c] ring-[#b12c2c]/25",
  Pending: "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/40",
}

const freeFeatures = [
  `Maximum ${FREE_ACTIVE_SERVICE_LIMIT} Active Services`,
  "Basic Vendor Dashboard",
  "Booking Request Management",
]

const premiumFeatures = [
  "Unlimited Active Services",
  "Premium Vendor Badge",
  "Featured Service Placement",
  "All Free Plan Features",
]

const SubscriptionPage = async ({ searchParams }: PageProps) => {
  const session = await requireRole("vendor")
  const { checkout } = await searchParams
  const subscription = await getVendorSubscription(session.user.id)

  const isPremium = subscription.plan === "premium"

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <header className="border-b border-white/10 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          Subscription Plans
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          Choose the plan that fits your wedding business. Premium unlocks
          unlimited services and featured placement.
        </p>
      </header>

      {checkout === "cancelled" && (
        <p
          role="status"
          className="rounded-lg border border-[#e9c46a]/40 bg-[#fdf6e3] px-4 py-3 text-sm text-[#8a6a1f]"
        >
          Checkout was cancelled — no charge was made and your plan has not
          changed.
        </p>
      )}

      {/* Active plan status */}
      <section className="rounded-xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[#9c8a80] uppercase">
              Active Plan Status
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h2 className="font-serif text-xl font-semibold text-[#f7f0e8]">
                {isPremium ? "Premium Plan" : "Free Plan"}
              </h2>

              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1",
                  isPremium
                    ? "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/50"
                    : "bg-[#f8eaec] text-[#a4616b] ring-[#e8c9ce]"
                )}
              >
                {isPremium
                  ? "Unlimited Services"
                  : `${subscription.activeServices}/${FREE_ACTIVE_SERVICE_LIMIT} Active Services`}
              </span>
            </div>

            <p className="mt-1.5 text-xs text-[#9c8a80]">
              {isPremium
                ? `Current billing period valid until ${formatDate(subscription.currentPeriodEnd)}.`
                : `You can publish up to ${FREE_ACTIVE_SERVICE_LIMIT} active services on the Free plan.`}
            </p>
          </div>

          {isPremium ? <ManageSubscriptionButton /> : <UpgradeButton />}
        </div>
      </section>

      {/* Plan cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Free plan */}
        <section className="flex flex-col rounded-xl border border-white/10 bg-white/[0.04] p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-[#f7f0e8]">
              Free Plan
            </h2>

            {!isPremium && (
              <span className="rounded-full bg-[#f8eaec] px-2.5 py-0.5 text-[11px] font-semibold text-[#a4616b] ring-1 ring-[#e8c9ce]">
                Current Plan
              </span>
            )}
          </div>

          <p className="mt-1.5 text-sm leading-relaxed text-[#9c8a80]">
            Ideal for boutique vendors getting started on WedPlan.
          </p>

          <p className="mt-5 flex items-end gap-1.5">
            <span className="font-serif text-3xl font-semibold text-[#f7f0e8]">
              $0
            </span>
            <span className="pb-1 text-xs text-[#9c8a80]">/ month</span>
          </p>

          <ul className="mt-5 space-y-2.5">
            {freeFeatures.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2 text-sm text-[#c2b4ab]"
              >
                <Check className="mt-0.5 size-4 shrink-0 text-[#8e2333]" />
                {feature}
              </li>
            ))}
          </ul>
        </section>

        {/* Premium plan */}
        <section
          className={cn(
            "flex flex-col rounded-xl border p-6 shadow-[0_1px_2px_rgba(43,20,20,0.04)]",
            isPremium
              ? "border-[#e9c46a]/60 bg-gradient-to-br from-[#4a3822]/90 via-white/[0.06] to-white/[0.04]"
              : "border-[#e9c46a]/40 bg-white/[0.04]"
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#f7f0e8]">
              <Crown className="size-4.5 text-[#c79a2e]" />
              Premium Plan
            </h2>

            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1",
                isPremium
                  ? "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/50"
                  : "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/50"
              )}
            >
              {isPremium ? (
                <>
                  <Sparkles className="size-3" />
                  Active Plan
                </>
              ) : (
                "Recommended"
              )}
            </span>
          </div>

          <p className="mt-1.5 text-sm leading-relaxed text-[#9c8a80]">
            Built for established wedding studios scaling bookings.
          </p>

          <p className="mt-5 flex items-end gap-1.5">
            <span className="font-serif text-3xl font-semibold text-[#f7f0e8]">
              ${PREMIUM_PRICE_USD}
            </span>
            <span className="pb-1 text-xs text-[#9c8a80]">/ month</span>
          </p>

          <ul className="mt-5 space-y-2.5">
            {premiumFeatures.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2 text-sm text-[#c2b4ab]"
              >
                <Check className="mt-0.5 size-4 shrink-0 text-[#c79a2e]" />
                {feature}
              </li>
            ))}
          </ul>

          {!isPremium && (
            <div className="mt-auto pt-6">
              <UpgradeButton className="w-full" />
            </div>
          )}
        </section>
      </div>

      {/* Payment history */}
      <section className="rounded-xl border border-white/10 bg-white/[0.04]">
        <div className="border-b border-white/10 px-5 py-4 sm:px-6">
          <h2 className="font-serif text-xl font-semibold text-[#f7f0e8]">
            Your Payment History
          </h2>
        </div>

        {subscription.payments.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#9c8a80] sm:px-6">
            No payments yet. Your Premium charges will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-semibold tracking-[0.14em] text-[#9c8a80] uppercase">
                  <th className="px-5 py-3 font-semibold sm:px-6">Plan</th>
                  <th className="px-5 py-3 font-semibold">Amount</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold sm:px-6">Date</th>
                </tr>
              </thead>

              <tbody>
                {subscription.payments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-white/[0.07] last:border-0"
                  >
                    <td className="px-5 py-3.5 font-medium text-[#f7f0e8] sm:px-6">
                      {payment.plan}
                    </td>
                    <td className="px-5 py-3.5 text-[#c2b4ab]">
                      ${payment.amount.toLocaleString("en-US")}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1",
                          paymentStatusStyles[payment.status]
                        )}
                      >
                        {payment.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[#9c8a80] sm:px-6">
                      {formatDate(payment.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default SubscriptionPage
