import Link from "next/link"
import { Crown } from "lucide-react"
import { requireRole } from "@/lib/session"
import { countActiveVendorServices, getVendorPlan } from "@/lib/subscriptions"
import { FREE_ACTIVE_SERVICE_LIMIT } from "@/app/types/subscription"
import AddServiceForm from "./add-service-form"

const AddServicePage = async () => {
  const session = await requireRole("vendor")

  const [plan, activeServices] = await Promise.all([
    getVendorPlan(session.user.id),
    countActiveVendorServices(session.user.id),
  ])

  const atLimit = plan === "free" && activeServices >= FREE_ACTIVE_SERVICE_LIMIT

  return (
    <div className="space-y-8">
      {/* Page Heading */}
      <header className="border-b border-white/10 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          Add New Wedding Service
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          Publish a new wedding package. Submissions start as Pending until
          reviewed by an administrator.
        </p>
      </header>

      {atLimit ? (
        <section className="rounded-2xl border border-[#e8c9ce] bg-gradient-to-br from-[#f8e9eb] via-[#fff8f1] to-[#fdf6e3] p-6 sm:p-8">
          <span className="flex size-12 items-center justify-center rounded-full bg-[#fdf6e3] text-[#c79a2e] ring-1 ring-[#e9c46a]/40">
            <Crown className="size-5" />
          </span>

          <h2 className="mt-4 font-serif text-2xl font-semibold text-[#2b1414]">
            Your Free plan is full
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#6b625d]">
            The Free plan includes {FREE_ACTIVE_SERVICE_LIMIT} active services
            and you are using all {activeServices}. Pause one of your existing
            services to free a slot, or upgrade to Premium for unlimited active
            services and featured placement.
          </p>

          <div className="mt-5 max-w-sm">
            <div className="flex items-center justify-between text-xs font-medium text-[#8a7f79]">
              <span>Active services</span>
              <span>
                {activeServices}/{FREE_ACTIVE_SERVICE_LIMIT}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f0e6d0]">
              <div
                className="h-full rounded-full bg-[#c79a2e]"
                style={{
                  width: `${Math.min(
                    100,
                    (activeServices / FREE_ACTIVE_SERVICE_LIMIT) * 100
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/dashboard/vendor/subscription"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
            >
              <Crown className="size-4" />
              Upgrade to Premium
            </Link>

            <Link
              href="/dashboard/vendor/services"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-[#d8d0c8] bg-white/70 px-6 text-sm font-medium text-[#2b1414] transition-colors hover:bg-white"
            >
              Manage My Services
            </Link>
          </div>
        </section>
      ) : (
        <AddServiceForm />
      )}
    </div>
  )
}

export default AddServicePage
