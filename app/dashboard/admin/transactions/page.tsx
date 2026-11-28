import { AdminTransactions } from "@/components/admin/admin-transactions"
import { listAdminTransactions } from "@/lib/admin"
import { requireRole } from "@/lib/session"

export default async function AdminTransactionsPage() {
  await requireRole("admin")
  const initial = await listAdminTransactions()

  return <AdminTransactions initial={initial} />
}
