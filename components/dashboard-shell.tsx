"use client"

import { AmbientGlow } from "@/components/ambient-glow"
import { PortalSidebar, portalConfig } from "@/components/portal-sidebar"
import type { Role } from "@/lib/session"

// Keep every vendor and admin portal on the same dark surface as the homepage.
const dashboardBackground = "#1f1409"

type DashboardShellProps = {
  role: Role
  userName?: string | null
  /** Plan label for the portal badge (vendors only). */
  plan?: string
  children: React.ReactNode
}

/**
 * The chrome around every portal page: the role's sidebar plus the content
 * column. `/dashboard` itself only exists to bounce the caller into their own
 * portal, so this renders the portal shell on every dashboard path.
 */
export function DashboardShell({
  role,
  userName,
  plan,
  children,
}: DashboardShellProps) {
  const portal = portalConfig[role]

  return (
    <section
      className="dark relative min-h-[calc(100svh-7rem)]"
      style={{ backgroundColor: dashboardBackground }}
    >
      <AmbientGlow />

      <div className="relative mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:gap-8 lg:py-10">
        <PortalSidebar
          title={portal.title}
          menu={portal.menu}
          plan={plan ?? portal.plan}
          userName={userName}
          tone="dark"
        />
        <main className="min-w-0 flex-1 text-[#f7f0e8]">{children}</main>
      </div>
    </section>
  )
}
