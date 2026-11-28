"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { authClient, useSession } from "@/lib/auth-client"
import { getAppRole } from "@/lib/roles"
import { ChevronDown, LayoutDashboard, Settings, LogOut } from "lucide-react"
import { cn } from "@/lib/utils"

export function UserAvatar() {
  const { data: session } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const isAdminPanel = pathname.startsWith("/dashboard/admin")
  const router = useRouter()

  const user = session?.user

  if (!user) return null
  const role = getAppRole(user)

  async function handleLogout() {
    await authClient.signOut()
    setIsOpen(false)
    router.push("/sign-in")
    router.refresh()
  }

  const initials = user.name
    ?.split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  // "/dashboard" resolves to the user's own portal server-side.
  const dashboardLink = "/dashboard"

  const profileLink =
    role === "vendor"
      ? "/dashboard/vendor/profile"
      : role === "admin"
        ? "/dashboard/admin/profile"
        : "/dashboard/customer/profile"

  return (
    <div className="relative">
      {/* Avatar Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 py-1 pr-3 pl-1 transition hover:bg-white/15"
      >
        {user.image ? (
          <Image
            src={user.image}
            alt={user.name || "Profile"}
            width={36}
            height={36}
            unoptimized
            className="size-9 rounded-full object-cover"
          />
        ) : (
          <div className="flex size-9 items-center justify-center rounded-full bg-[#8e2333] text-sm font-semibold text-white">
            {initials || "U"}
          </div>
        )}

        <div className="hidden text-left sm:block">
          <p className="max-w-32 truncate text-sm font-medium text-[#f7f0e8]">
            {user.name || "User"}
          </p>

          <p className="text-[10px] text-[#c2b4ab] capitalize">{role}</p>
        </div>

        <ChevronDown
          className={cn(
            "size-4 text-[#c2b4ab] transition-transform",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close profile menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setIsOpen(false)}
          />

          <div
            className={cn(
              "absolute top-full right-0 z-50 mt-3 w-64 overflow-hidden rounded-xl border shadow-xl",
              isAdminPanel
                ? "border-white/10 bg-[#241413]"
                : "border-[#e9e3dd] bg-white"
            )}
          >
            {/* User Information */}
            <div
              className={cn(
                "border-b px-4 py-4",
                isAdminPanel ? "border-white/10" : "border-[#eee9e4]"
              )}
            >
              <p
                className={cn(
                  "truncate text-sm font-semibold",
                  isAdminPanel ? "text-[#f7f0e8]" : "text-[#2b1414]"
                )}
              >
                {user.name || "User"}
              </p>

              <p
                className={cn(
                  "mt-1 truncate text-xs",
                  isAdminPanel ? "text-[#9c8a80]" : "text-[#8a817b]"
                )}
              >
                {user.email}
              </p>

              <div className="mt-3">
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-semibold capitalize",
                    isAdminPanel
                      ? "bg-[#b12c2c]/25 text-[#f0bcbc]"
                      : "bg-[#f8e9eb] text-[#8e2333]"
                  )}
                >
                  {role}
                </span>
              </div>
            </div>

            {/* Menu Items */}
            <div
              className={cn(
                "border-b p-2",
                isAdminPanel ? "border-white/10" : "border-[#eee9e4]"
              )}
            >
              <Link
                href={dashboardLink}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
                  isAdminPanel
                    ? "text-[#e5d9cf] hover:bg-white/10"
                    : "text-[#39302d] hover:bg-[#f7f4f2]"
                )}
              >
                <LayoutDashboard className="size-4 text-[#8e2333]" />
                Dashboard
              </Link>

              <Link
                href={profileLink}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
                  isAdminPanel
                    ? "text-[#e5d9cf] hover:bg-white/10"
                    : "text-[#39302d] hover:bg-[#f7f4f2]"
                )}
              >
                <Settings className="size-4 text-[#8e2333]" />
                Profile Settings
              </Link>
            </div>

            {/* Logout */}
            <div className="p-2">
              <button
                type="button"
                onClick={handleLogout}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                  isAdminPanel
                    ? "text-[#f0bcbc] hover:bg-[#b12c2c]/15"
                    : "text-[#a43b43] hover:bg-[#f8e9eb]"
                )}
              >
                <LogOut className="size-4" />
                Logout
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
