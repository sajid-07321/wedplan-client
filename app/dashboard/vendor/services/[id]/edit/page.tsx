import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { requireRole } from "@/lib/session"
import AddServiceForm from "../../new/add-service-form"

// Backend ids are Mongo ObjectIds — anything else cannot exist.
const SERVICE_ID_PATTERN = /^[0-9a-f]{24}$/i

type EditServicePageProps = {
  params: Promise<{ id: string }>
}

const EditServicePage = async ({ params }: EditServicePageProps) => {
  await requireRole("vendor")

  const { id } = await params
  if (!SERVICE_ID_PATTERN.test(id)) {
    notFound()
  }

  return (
    <div className="space-y-8">
      {/* Page Heading */}
      <header className="border-b border-white/10 pb-6">
        <Link
          href="/dashboard/vendor/services"
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-[#9c8a80] transition-colors hover:text-[#f7f0e8]"
        >
          <ArrowLeft className="size-3.5" />
          My Services
        </Link>

        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          Edit Wedding Service
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          Update pricing, coverage, and description. Saved changes keep the
          service&apos;s current approval status.
        </p>
      </header>

      {/* The form fetches the current values for `serviceId` on mount. */}
      <AddServiceForm serviceId={id} />
    </div>
  )
}

export default EditServicePage
