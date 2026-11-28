import Link from "next/link"
import { Crown, PlusCircle } from "lucide-react"
import { requireRole } from "@/lib/session"
import { countActiveVendorServices, getVendorPlan } from "@/lib/subscriptions"
import { FREE_ACTIVE_SERVICE_LIMIT } from "@/app/types/subscription"
import ServicesList from "./services-list"

const VendorServicesPage = async () => {
  const session = await requireRole("vendor")

  const [plan, activeServices] = await Promise.all([
    getVendorPlan(session.user.id),
    countActiveVendorServices(session.user.id),
  ])

  const isPremium = plan === "premium"
  const canAdd = isPremium || activeServices < FREE_ACTIVE_SERVICE_LIMIT

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <header className="border-b border-white/10 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          My Wedding Services
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          Edit service packages, track admin approval status, and toggle
          availability.
        </p>
      </header>

      <section className="space-y-4">
        {/* Primary action + plan usage */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {isPremium ? (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#fdf6e3] px-3 py-1 text-xs font-semibold text-[#8a6a1f] ring-1 ring-[#e9c46a]/50">
              <Crown className="size-3.5" />
              Premium — unlimited active services
            </span>
          ) : (
            <span className="text-sm text-[#9c8a80]">
              Free plan:{" "}
              <span className="font-semibold text-[#f7f0e8]">
                {activeServices} of {FREE_ACTIVE_SERVICE_LIMIT}
              </span>{" "}
              active services used
            </span>
          )}

          <Link
            href={
              canAdd
                ? "/dashboard/vendor/services/new"
                : "/dashboard/vendor/subscription"
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
          >
            {canAdd ? (
              <PlusCircle className="size-4" />
            ) : (
              <Crown className="size-4" />
            )}
            {canAdd ? "Add New Service" : "Upgrade to Add More"}
          </Link>
        </div>

        <ServicesList />
      </section>
    </div>
  )
}

export default VendorServicesPage
