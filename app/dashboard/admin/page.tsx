import Link from "next/link"
import {
  BriefcaseBusiness,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Store,
  Users,
  UserRound,
} from "lucide-react"
import { AdminPageHeader, adminCardClass } from "@/components/admin/admin-ui"
import { getAdminOverview } from "@/lib/admin"
import { requireRole } from "@/lib/session"

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

const AdminDashboardPage = async () => {
  await requireRole("admin")
  const stats = await getAdminOverview()

  const cards = [
    {
      label: "Total Registered Users",
      value: stats.totalUsers,
      icon: Users,
      iconClass: "bg-[#f8eaec] text-[#8e2333]",
    },
    {
      label: "Total Vendors",
      value: stats.vendors,
      icon: Store,
      iconClass: "bg-[#eeeafd] text-[#6651b8]",
    },
    {
      label: "Total Customers",
      value: stats.customers,
      icon: UserRound,
      iconClass: "bg-[#e6f4ec] text-[#2f7d52]",
    },
    {
      label: "Total Services",
      value: stats.totalServices,
      icon: BriefcaseBusiness,
      iconClass: "bg-[#e8f1fa] text-[#2c6e9e]",
    },
    {
      label: "Pending Services",
      value: stats.pendingServices,
      icon: Clock3,
      iconClass: "bg-[#fdf6e3] text-[#8a6a1f]",
    },
    {
      label: "Total Transactions",
      value: stats.totalTransactions,
      icon: CreditCard,
      iconClass: "bg-[#f4eafa] text-[#8052a5]",
    },
  ]

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Admin Dashboard Overview"
        description="Monitor platform growth, approve vendor services, manage users, and audit Stripe transactions."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon, iconClass }) => (
          <section
            key={label}
            className={`${adminCardClass} flex min-h-28 items-center justify-between gap-4 p-5`}
          >
            <div>
              <p className="text-sm text-[#9c8a80]">{label}</p>
              <p className="mt-2 font-serif text-2xl font-semibold text-[#f7f0e8]">
                {value.toLocaleString("en-US")}
              </p>
            </div>
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
            >
              <Icon className="size-5" />
            </span>
          </section>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={`${adminCardClass} min-h-48 p-6`}>
          <div className="flex items-center gap-2">
            <CircleDollarSign className="size-5 text-[#3f8f5f]" />
            <h2 className="font-serif text-lg font-semibold text-[#f7f0e8]">
              Verified Subscription Revenue
            </h2>
          </div>
          <p className="mt-5 font-serif text-3xl font-semibold text-[#f7f0e8]">
            {currency.format(stats.verifiedRevenue)}
          </p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#9c8a80]">
            Calculated from completed Stripe checkout sessions verified by the
            payment webhook or server-side checkout verification.
          </p>
          <Link
            href="/dashboard/admin/transactions"
            className="mt-4 inline-flex h-9 items-center rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
          >
            View Transactions
          </Link>
        </section>

        <section className={`${adminCardClass} min-h-48 p-6`}>
          <h2 className="font-serif text-lg font-semibold text-[#f7f0e8]">
            Quick Moderation
          </h2>
          <p className="mt-2 text-sm text-[#9c8a80]">
            Review submissions and manage platform accounts.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/dashboard/admin/services?status=pending"
              className="inline-flex h-10 items-center rounded-lg bg-[#8e2333] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
            >
              Review Pending Services ({stats.pendingServices})
            </Link>
            <Link
              href="/dashboard/admin/users"
              className="inline-flex h-10 items-center rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
            >
              Manage Users
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}

export default AdminDashboardPage
