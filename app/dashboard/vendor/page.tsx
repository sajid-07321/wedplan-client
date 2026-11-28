import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import {
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Crown,
  PlusCircle,
} from "lucide-react"
import { requireRole } from "@/lib/session"
import { listVendorBookings } from "@/lib/bookings"
import { countVendorServices, getVendorSubscription } from "@/lib/subscriptions"
import { FREE_ACTIVE_SERVICE_LIMIT } from "@/app/types/subscription"
import { cn } from "@/lib/utils"

type Stat = {
  id: string
  label: string
  value: number
  icon: LucideIcon
  iconClassName: string
}

function formatDate(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

const VendorDashboardPage = async () => {
  const session = await requireRole("vendor")

  const [subscription, bookings, totalServices] = await Promise.all([
    getVendorSubscription(session.user.id),
    listVendorBookings(session.user.id),
    countVendorServices(session.user.id),
  ])

  const isPremium = subscription.plan === "premium"
  const canAddService =
    isPremium || subscription.activeServices < FREE_ACTIVE_SERVICE_LIMIT

  const stats: Stat[] = [
    {
      id: "total-services",
      label: "Total Services",
      value: totalServices,
      icon: Briefcase,
      iconClassName: "bg-[#f8eaec] text-[#8e2333]",
    },
    {
      id: "approved",
      label: "Active Services",
      value: subscription.activeServices,
      icon: CheckCircle2,
      iconClassName: "bg-[#e6f4ec] text-[#2f7d52]",
    },
    {
      id: "pending",
      label: "Pending Requests",
      value: bookings.filter((booking) => booking.status === "pending").length,
      icon: Clock,
      iconClassName: "bg-[#fdf6e3] text-[#8a6a1f]",
    },
    {
      id: "bookings",
      label: "Accepted Bookings",
      value: bookings.filter((booking) => booking.status === "accepted").length,
      icon: CalendarCheck,
      iconClassName: "bg-[#e8f1fa] text-[#2c6e9e]",
    },
  ]

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <header className="border-b border-white/10 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          Vendor Dashboard Overview
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          Monitor your published wedding services, incoming couple requests, and
          subscription status.
        </p>
      </header>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.id}
            className="rounded-xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-white/20"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-sm text-[#c2b4ab]">{stat.label}</span>
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg",
                  stat.iconClassName
                )}
              >
                <stat.icon className="size-4.5" />
              </span>
            </div>

            <p className="mt-4 font-serif text-3xl font-semibold text-[#f7f0e8]">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Subscription plan */}
      <section
        className={cn(
          "rounded-2xl border p-6",
          isPremium
            ? "border-[#e9c46a]/50 bg-gradient-to-r from-[#4a3822]/90 via-white/[0.06] to-white/[0.04]"
            : "border-white/10 bg-white/[0.04]"
        )}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-3">
              <Crown
                className={cn(
                  "size-5 shrink-0",
                  isPremium ? "text-[#c79a2e]" : "text-[#8a7f79]"
                )}
              />
              <h2 className="font-serif text-xl font-semibold text-[#2b1414]">
                Current Subscription Plan
              </h2>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1",
                  isPremium
                    ? "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/50"
                    : "bg-[#f8eaec] text-[#a4616b] ring-[#e8c9ce]"
                )}
              >
                {isPremium ? "Premium Plan" : "Free Plan"}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#6b625d]">
              {isPremium
                ? "Unlimited active services, featured placement, and the Premium vendor badge are all active on your account."
                : `Free Plan allows up to ${FREE_ACTIVE_SERVICE_LIMIT} active wedding services. Upgrade to Premium for unlimited services.`}
            </p>

            <p className="mt-2 text-xs font-medium text-[#8a7f79]">
              {isPremium
                ? `Current billing period valid until ${formatDate(subscription.currentPeriodEnd) || "—"}.`
                : `${subscription.activeServices} of ${FREE_ACTIVE_SERVICE_LIMIT} active service slots used.`}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
            <Link
              href={
                canAddService
                  ? "/dashboard/vendor/services/new"
                  : "/dashboard/vendor/subscription"
              }
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
            >
              <PlusCircle className="size-4" />
              {canAddService ? "Add Service" : "Upgrade to Add More"}
            </Link>

            <Link
              href="/dashboard/vendor/subscription"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
            >
              {isPremium ? "Manage Subscription" : "Upgrade to Premium"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default VendorDashboardPage
