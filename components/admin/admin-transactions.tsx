"use client"

import { useState, type FormEvent } from "react"
import { Search } from "lucide-react"
import type {
  AdminListResponse,
  AdminPageResult,
  AdminTransactionItem,
} from "@/app/types/admin"
import {
  AdminAlert,
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  adminCardClass,
  adminInputClass,
} from "@/components/admin/admin-ui"

type Filters = { search: string; status: string; page: number }

function formatCurrency(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  })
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

export function AdminTransactions({
  initial,
}: {
  initial: AdminPageResult<AdminTransactionItem>
}) {
  const [result, setResult] = useState(initial)
  const [filters, setFilters] = useState<Filters>({
    search: "",
    status: "all",
    page: initial.page,
  })
  const [searchInput, setSearchInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function loadTransactions(nextFilters: Filters) {
    setLoading(true)
    setError("")
    const params = new URLSearchParams({ page: String(nextFilters.page) })
    if (nextFilters.search) params.set("search", nextFilters.search)
    if (nextFilters.status !== "all") params.set("status", nextFilters.status)

    try {
      const response = await fetch(`/api/admin/transactions?${params}`, {
        cache: "no-store",
      })
      const payload =
        (await response.json()) as AdminListResponse<AdminTransactionItem>
      if (!response.ok || !payload.success) {
        throw new Error(
          payload.success ? "Could not load transactions." : payload.message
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
      setError(
        err instanceof Error ? err.message : "Could not load transactions."
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await loadTransactions({
      ...filters,
      search: searchInput.trim(),
      page: 1,
    })
  }

  async function changeStatus(status: string) {
    await loadTransactions({ ...filters, status, page: 1 })
  }

  async function changePage(page: number) {
    await loadTransactions({ ...filters, page })
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Platform Transactions"
        description="Read-only audit log of Stripe Checkout subscription payments. Payment records are stored after Stripe verification."
      />

      <form
        onSubmit={handleSearch}
        className={`${adminCardClass} flex flex-col gap-3 p-3 sm:flex-row`}
      >
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search transactions</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#9c8a80]" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by vendor name or email..."
            className={`${adminInputClass} pl-10`}
          />
        </label>

        <label className="sm:w-52">
          <span className="sr-only">Filter by transaction status</span>
          <select
            value={filters.status}
            onChange={(event) => void changeStatus(event.target.value)}
            className={adminInputClass}
          >
            <option value="all">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>
      </form>

      {error && <AdminAlert>{error}</AdminAlert>}

      <section className={`${adminCardClass} overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <h2 className="font-serif text-lg font-semibold text-[#f7f0e8]">
            Verified Stripe Payments
          </h2>
          <span className="text-sm text-[#9c8a80]">
            {result.total.toLocaleString("en-US")} records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead className="border-y border-white/10 bg-white/[0.03] text-[11px] font-semibold tracking-wide text-[#9c8a80] uppercase">
              <tr>
                <th className="px-4 py-3 sm:px-5">Vendor</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Transaction Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {result.items.map((transaction) => (
                <tr
                  key={transaction.id}
                  className="transition-colors hover:bg-white/[0.04]"
                >
                  <td className="px-4 py-3 sm:px-5">
                    <p className="font-medium text-[#f7f0e8]">
                      {transaction.vendorName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#9c8a80]">
                      {transaction.vendorEmail || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#e5d9cf]">
                    {transaction.plan}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-[#f7f0e8]">
                    {formatCurrency(transaction.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge
                      tone={
                        transaction.status === "Completed"
                          ? "success"
                          : transaction.status === "Pending"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {transaction.status}
                    </AdminStatusBadge>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#9c8a80]">
                    {formatDate(transaction.date)}
                  </td>
                </tr>
              ))}

              {result.items.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-sm text-[#9c8a80]"
                  >
                    {loading
                      ? "Loading transactions..."
                      : "No verified Stripe transactions match these filters."}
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
    </div>
  )
}
