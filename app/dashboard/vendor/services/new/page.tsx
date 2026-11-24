import { requireRole } from "@/lib/session"
import AddServiceForm from "./add-service-form"

const AddServicePage = async () => {
  await requireRole("vendor")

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

      <AddServiceForm />
    </div>
  )
}

export default AddServicePage
