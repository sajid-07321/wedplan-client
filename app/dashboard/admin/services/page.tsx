import { AdminServices } from "@/components/admin/admin-services"
import { listAdminServices } from "@/lib/admin"
import { requireRole } from "@/lib/session"

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  await requireRole("admin")
  const params = await searchParams
  const initialStatus =
    params.status === "pending" ||
    params.status === "approved" ||
    params.status === "rejected"
      ? params.status
      : "all"
  const initial = await listAdminServices({ status: initialStatus })

  return <AdminServices initial={initial} initialStatus={initialStatus} />
}
