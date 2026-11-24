import Link from "next/link"
import { PlusCircle } from "lucide-react"
import { requireRole } from "@/lib/session"
import ServicesList from "./services-list"

const VendorServicesPage = async () => {
  await requireRole("vendor")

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
        {/* Primary action */}
        <div className="flex justify-end">
          <Link
            href="/dashboard/vendor/services/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
          >
            <PlusCircle className="size-4" />
            Add New Service
          </Link>
        </div>

        <ServicesList />
      </section>
    </div>
  )
}

export default VendorServicesPage
