import { DashboardShell } from "@/components/dashboard-shell"
import { getVendorPlan } from "@/lib/subscriptions"
import { getAppRole, requireSession } from "@/lib/session"

const DashboardLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await requireSession()
  const role = getAppRole(session.user)

  // The sidebar badge reads the live plan, so an upgrade is visible as soon as
  // the success screen refreshes the dashboard.
  const plan =
    role === "vendor"
      ? (await getVendorPlan(session.user.id)) === "premium"
        ? "Premium"
        : "Free"
      : undefined

  const vendor = session.user as typeof session.user & {
    businessName?: string | null
  }
  const userName =
    role === "vendor" && vendor.businessName
      ? vendor.businessName
      : session.user.name

  return (
    <DashboardShell role={role} userName={userName} plan={plan}>
      {children}
    </DashboardShell>
  )
}

export default DashboardLayout
