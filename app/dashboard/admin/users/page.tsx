import { AdminUsers } from "@/components/admin/admin-users"
import { listAdminUsers } from "@/lib/admin"
import { requireRole } from "@/lib/session"

export default async function AdminUsersPage() {
  const session = await requireRole("admin")
  const initial = await listAdminUsers()

  return <AdminUsers initial={initial} adminUserId={session.user.id} />
}
