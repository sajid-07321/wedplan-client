"use client"

import { useState, type FormEvent } from "react"
import { Eye, Search, ShieldOff, ShieldCheck, X } from "lucide-react"
import type {
  AdminActionResponse,
  AdminListResponse,
  AdminPageResult,
  AdminUserItem,
} from "@/app/types/admin"
import {
  AdminAlert,
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  adminCardClass,
  adminInputClass,
} from "@/components/admin/admin-ui"

type Filters = {
  search: string
  role: string
  status: string
  page: number
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function AdminUsers({
  initial,
  adminUserId,
}: {
  initial: AdminPageResult<AdminUserItem>
  adminUserId: string
}) {
  const [result, setResult] = useState(initial)
  const [filters, setFilters] = useState<Filters>({
    search: "",
    role: "all",
    status: "all",
    page: initial.page,
  })
  const [searchInput, setSearchInput] = useState("")
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null)
  const [busyUserId, setBusyUserId] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  async function loadUsers(nextFilters: Filters) {
    setLoading(true)
    setError("")
    const params = new URLSearchParams({ page: String(nextFilters.page) })
    if (nextFilters.search) params.set("search", nextFilters.search)
    if (nextFilters.role !== "all") params.set("role", nextFilters.role)
    if (nextFilters.status !== "all") params.set("status", nextFilters.status)

    try {
      const response = await fetch(`/api/admin/users?${params}`, {
        cache: "no-store",
      })
      const payload =
        (await response.json()) as AdminListResponse<AdminUserItem>
      if (!response.ok || !payload.success) {
        throw new Error(
          payload.success ? "Could not load users." : payload.message
        )
      }

      setResult({
        items: payload.items,
        page: payload.page,
        pageSize: payload.pageSize,
        total: payload.total,
        totalPages: payload.totalPages,
      })
      setFilters(nextFilters)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users.")
    } finally {
      setLoading(false)
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await loadUsers({ ...filters, search: searchInput.trim(), page: 1 })
  }

  async function updateFilter(key: "role" | "status", value: string) {
    await loadUsers({ ...filters, [key]: value, page: 1 })
  }

  async function changePage(page: number) {
    await loadUsers({ ...filters, page })
  }

  async function toggleBlock(user: AdminUserItem) {
    const action = user.status === "Blocked" ? "unblock" : "block"
    if (
      action === "block" &&
      !window.confirm(
        `Block ${user.name || user.email}? They will be signed out.`
      )
    ) {
      return
    }

    setBusyUserId(user.id)
    setError("")
    setSuccess("")
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, userId: user.id }),
      })
      const payload = (await response.json()) as AdminActionResponse
      if (!response.ok || !payload.success) {
        throw new Error(
          payload.success ? "Could not update this user." : payload.message
        )
      }

      setSuccess(payload.message)
      await loadUsers(filters)
      if (selectedUser?.id === user.id) {
        setSelectedUser({
          ...user,
          status: action === "block" ? "Blocked" : "Active",
        })
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update this user."
      )
    } finally {
      setBusyUserId("")
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Manage Users"
        description="Review registered accounts, inspect account details, and manage access to the platform."
      />

      <form
        onSubmit={handleSearch}
        className={`${adminCardClass} flex flex-col gap-3 p-3 sm:flex-row`}
      >
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#9c8a80]" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name, email, or business name..."
            className={`${adminInputClass} pl-10`}
          />
        </label>

        <label className="sm:w-44">
          <span className="sr-only">Filter by role</span>
          <select
            value={filters.role}
            onChange={(event) => void updateFilter("role", event.target.value)}
            className={adminInputClass}
          >
            <option value="all">All Roles</option>
            <option value="vendor">Vendor</option>
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </select>
        </label>

        <label className="sm:w-40">
          <span className="sr-only">Filter by status</span>
          <select
            value={filters.status}
            onChange={(event) =>
              void updateFilter("status", event.target.value)
            }
            className={adminInputClass}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>
      </form>

      {error && <AdminAlert>{error}</AdminAlert>}
      {success && <AdminAlert tone="success">{success}</AdminAlert>}

      <section className={`${adminCardClass} overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <h2 className="font-serif text-lg font-semibold text-[#f7f0e8]">
            User Accounts
          </h2>
          <span className="text-sm text-[#9c8a80]">
            {result.total.toLocaleString("en-US")} users
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead className="border-y border-white/10 bg-white/[0.03] text-[11px] font-semibold tracking-wide text-[#9c8a80] uppercase">
              <tr>
                <th className="px-4 py-3 sm:px-5">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right sm:px-5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {result.items.map((user) => {
                const isSelf = user.id === adminUserId
                const isBusy = busyUserId === user.id

                return (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-white/[0.04]"
                  >
                    <td className="px-4 py-3 sm:px-5">
                      <p className="font-medium text-[#f7f0e8]">
                        {user.name || "Unnamed account"}
                      </p>
                      {user.businessName && (
                        <p className="text-xs text-[#9c8a80]">
                          {user.businessName}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-[#9c8a80]">
                        {user.email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        tone={user.role === "admin" ? "warning" : "neutral"}
                      >
                        {user.role}
                      </AdminStatusBadge>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#e5d9cf]">
                      {user.role === "vendor" ? user.plan : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge
                        tone={user.status === "Active" ? "success" : "danger"}
                      >
                        {user.status}
                      </AdminStatusBadge>
                    </td>
                    <td className="px-4 py-3 sm:px-5">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedUser(user)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
                        >
                          <Eye className="size-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || isBusy}
                          onClick={() => void toggleBlock(user)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            user.status === "Blocked"
                              ? "bg-[#2f7d52] hover:bg-[#276b46]"
                              : "bg-[#b12c2c] hover:bg-[#c93a3a]"
                          }`}
                        >
                          {user.status === "Blocked" ? (
                            <ShieldCheck className="size-3.5" />
                          ) : (
                            <ShieldOff className="size-3.5" />
                          )}
                          {isBusy
                            ? "Saving..."
                            : user.status === "Blocked"
                              ? "Unblock"
                              : "Block"}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {result.items.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-sm text-[#9c8a80]"
                  >
                    {loading
                      ? "Loading users..."
                      : "No users match these filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={result.page}
          totalPages={result.totalPages}
          onPageChange={(page) => void changePage(page)}
          disabled={loading}
        />
      </section>

      {selectedUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#211815]/45 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-user-dialog-title"
            className={`${adminCardClass} w-full max-w-lg p-5 shadow-2xl sm:p-6`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="admin-user-dialog-title"
                  className="font-serif text-xl font-semibold text-[#f7f0e8]"
                >
                  User Details
                </h2>
                <p className="mt-1 text-sm text-[#9c8a80]">
                  Account information and access status.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close user details"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-2 text-[#9c8a80] transition-colors hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
            </div>

            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">Name</dt>
                <dd className="mt-1 text-sm font-medium text-[#f7f0e8]">
                  {selectedUser.name || "Unnamed account"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">Email</dt>
                <dd className="mt-1 text-sm break-all text-[#f7f0e8]">
                  {selectedUser.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">
                  Business Name
                </dt>
                <dd className="mt-1 text-sm text-[#f7f0e8]">
                  {selectedUser.businessName || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">Role</dt>
                <dd className="mt-1 text-sm text-[#f7f0e8] capitalize">
                  {selectedUser.role}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">Plan</dt>
                <dd className="mt-1 text-sm text-[#f7f0e8]">
                  {selectedUser.role === "vendor" ? selectedUser.plan : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">Status</dt>
                <dd className="mt-1 text-sm text-[#f7f0e8]">
                  {selectedUser.status}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">
                  Email Verified
                </dt>
                <dd className="mt-1 text-sm text-[#f7f0e8]">
                  {selectedUser.emailVerified ? "Yes" : "No"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#9c8a80]">Joined</dt>
                <dd className="mt-1 text-sm text-[#f7f0e8]">
                  {formatDate(selectedUser.createdAt)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  )
}
