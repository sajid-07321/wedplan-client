"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { LucideIcon } from "lucide-react"
import {
  CalendarCheck,
  CalendarDays,
  CreditCard,
  CirclePlus,
  Crown,
  LayoutGrid,
  Settings,
  Store,
  Users,
} from "lucide-react"
import { cn, findActiveItem } from "@/lib/utils"
import type { Role } from "@/lib/session"

type PortalMenuItem = {
  id: string
  name: string
  url: string
  icon: LucideIcon
}

const vendorMenu: PortalMenuItem[] = [
  {
    id: "overview",
    name: "Overview",
    url: "/dashboard/vendor",
    icon: LayoutGrid,
  },
  {
    id: "services",
    name: "My Services",
    url: "/dashboard/vendor/services",
    icon: Store,
  },
  {
    id: "add-service",
    name: "Add Service",
    url: "/dashboard/vendor/services/new",
    icon: CirclePlus,
  },
  {
    id: "bookings",
    name: "Booking Requests",
    url: "/dashboard/vendor/bookings",
    icon: CalendarCheck,
  },
  {
    id: "subscription",
    name: "Subscription",
    url: "/dashboard/vendor/subscription",
    icon: Crown,
  },
  {
    id: "profile",
    name: "Profile Settings",
    url: "/dashboard/vendor/profile",
    icon: Settings,
  },
]

const customerMenu: PortalMenuItem[] = [
  {
    id: "overview",
    name: "Overview",
    url: "/dashboard/customer",
    icon: LayoutGrid,
  },
  {
    id: "bookings",
    name: "My Bookings",
    url: "/dashboard/customer/bookings",
    icon: CalendarDays,
  },
  {
    id: "profile",
    name: "Profile Settings",
    url: "/dashboard/customer/profile",
    icon: Settings,
  },
]

const adminMenu: PortalMenuItem[] = [
  {
    id: "overview",
    name: "Overview",
    url: "/dashboard/admin",
    icon: LayoutGrid,
  },
  {
    id: "users",
    name: "Manage Users",
    url: "/dashboard/admin/users",
    icon: Users,
  },
  {
    id: "services",
    name: "Manage Services",
    url: "/dashboard/admin/services",
    icon: Store,
  },
  {
    id: "transactions",
    name: "Transactions",
    url: "/dashboard/admin/transactions",
    icon: CreditCard,
  },
  {
    id: "profile",
    name: "Profile Settings",
    url: "/dashboard/admin/profile",
    icon: Settings,
  },
]

export type PortalConfig = {
  title: string
  plan?: string
  menu: PortalMenuItem[]
}

export const portalConfig: Record<Role, PortalConfig> = {
  vendor: { title: "Vendor Portal", plan: "Free", menu: vendorMenu },
  customer: { title: "Customer Portal", menu: customerMenu },
  admin: { title: "Admin Portal", menu: adminMenu },
}

type Tone = "light" | "dark"

const tones = {
  dark: {
    card: "border-white/10 bg-white/[0.04] shadow-[0_24px_48px_-32px_rgba(0,0,0,0.9)]",
    divider: "border-white/10",
    label: "text-[#9c8a80]",
    title: "text-[#f7f0e8]",
    freeBadge: "bg-[#b12c2c]/30 text-[#f0bcbc] ring-[#b12c2c]/40",
    premiumBadge: "bg-[#e9c46a]/15 text-[#e9c46a] ring-[#e9c46a]/35",
    userName: "text-[#9c8a80]",
    active:
      "bg-[#8e2333] font-medium text-white shadow-[0_12px_26px_-18px_rgba(142,35,51,1)]",
    inactive: "text-[#c2b4ab] hover:bg-white/5 hover:text-[#f7f0e8]",
  },
  light: {
    card: "border-[#ece5df] bg-white shadow-[0_18px_40px_-30px_rgba(43,20,20,0.35)]",
    divider: "border-[#ece5df]",
    label: "text-[#8a7f79]",
    title: "text-[#2b1414]",
    freeBadge: "bg-[#f8eaec] text-[#a4616b] ring-[#e8c9ce]",
    premiumBadge: "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/50",
    userName: "text-[#8a7f79]",
    active:
      "bg-[#8e2333] font-medium text-white shadow-[0_12px_26px_-18px_rgba(142,35,51,1)]",
    inactive: "text-[#6b625d] hover:bg-[#f6efe9] hover:text-[#2b1414]",
  },
} as const

type PortalSidebarProps = {
  title: string
  menu: PortalMenuItem[]
  userName?: string | null
  plan?: string
  tone?: Tone
}

export function PortalSidebar({
  title,
  menu,
  userName,
  plan,
  tone = "dark",
}: PortalSidebarProps) {
  const pathname = usePathname()
  const activeItem = findActiveItem(pathname, menu)
  const colors = tones[tone]
  const isPremium = plan?.toLowerCase() === "premium"

  return (
    <aside className="w-full shrink-0 lg:sticky lg:top-38 lg:w-64 lg:self-start">
      <div
        className={cn("rounded-2xl border p-4 backdrop-blur-sm", colors.card)}
      >
        {/* Workspace header */}
        <div className={cn("border-b pb-4", colors.divider)}>
          <span
            className={cn(
              "text-[11px] font-semibold tracking-[0.18em] uppercase",
              colors.label
            )}
          >
            Workspace
          </span>

          <div className="mt-2 flex items-center justify-between gap-2">
            <h2
              className={cn("font-serif text-lg font-semibold", colors.title)}
            >
              {title}
            </h2>

            {plan && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1",
                  isPremium ? colors.premiumBadge : colors.freeBadge
                )}
              >
                {plan}
              </span>
            )}
          </div>

          <p className={cn("mt-1 truncate text-xs", colors.userName)}>
            {userName || "WedPlan member"}
          </p>
        </div>

        {/* Navigation */}
        <nav
          aria-label={`${title} navigation`}
          className="mt-3 flex flex-col gap-1"
        >
          {menu.map((item) => {
            const isActive = activeItem?.id === item.id

            return (
              <Link
                key={item.id}
                href={item.url}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  isActive ? colors.active : colors.inactive
                )}
              >
                <item.icon className="size-4 shrink-0" />
                <span className="truncate">{item.name}</span>
              </Link>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}
