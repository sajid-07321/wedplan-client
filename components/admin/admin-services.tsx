"use client"

import Image from "next/image"
import { useState, type FormEvent } from "react"
import {
  Building2,
  Check,
  CircleAlert,
  MapPin,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react"
import type {
  AdminActionResponse,
  AdminServiceItem,
  AdminServiceListResponse,
  AdminServicePageResult,
} from "@/app/types/admin"
import {
  AdminAlert,
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  adminCardClass,
  adminInputClass,
} from "@/components/admin/admin-ui"
import { SERVICE_FALLBACK_IMAGE } from "@/lib/service-images"

type Filters = {
  search: string
  status: string
  category: string
  page: number
}

function formatPrice(price: number): string {
  return price.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  })
}

function statusTone(status: AdminServiceItem["status"]) {
  if (status === "approved") return "success"
  if (status === "rejected") return "danger"
  return "warning"
}

export function AdminServices({
  initial,
  initialStatus,
}: {
  initial: AdminServicePageResult
  initialStatus: string
}) {
  const [result, setResult] = useState(initial)
  const [filters, setFilters] = useState<Filters>({
    search: "",
    status: initialStatus,
    category: "all",
    page: initial.page,
  })
  const [searchInput, setSearchInput] = useState("")
  const [busyServiceId, setBusyServiceId] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  async function loadServices(nextFilters: Filters) {
    setLoading(true)
    setError("")
    const params = new URLSearchParams({ page: String(nextFilters.page) })
    if (nextFilters.search) params.set("search", nextFilters.search)
    if (nextFilters.status !== "all") params.set("status", nextFilters.status)
    if (nextFilters.category !== "all") {
      params.set("category", nextFilters.category)
    }

    try {
      const response = await fetch(`/api/admin/services?${params}`, {
        cache: "no-store",
      })
      const payload = (await response.json()) as AdminServiceListResponse
      if (!response.ok || !payload.success) {
        throw new Error(
          payload.success ? "Could not load services." : payload.message
        )
      }

      setResult({
        items: payload.items,
        page: payload.page,
        pageSize: payload.pageSize,
        total: payload.total,
        totalPages: payload.totalPages,
        categories: payload.categories,
      })
      setFilters(nextFilters)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load services.")
    } finally {
      setLoading(false)
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await loadServices({ ...filters, search: searchInput.trim(), page: 1 })
  }

  async function updateFilter(key: "status" | "category", value: string) {
    await loadServices({ ...filters, [key]: value, page: 1 })
  }

  async function changePage(page: number) {
    await loadServices({ ...filters, page })
  }

  async function performAction(
    service: AdminServiceItem,
    action: "approve" | "reject" | "activate" | "deactivate" | "delete"
  ) {
    const confirmation =
      action === "delete"
        ? `Delete "${service.serviceName}"? This cannot be undone.`
        : action === "reject"
          ? `Reject "${service.serviceName}"? It will be hidden from the marketplace.`
          : null
    if (confirmation && !window.confirm(confirmation)) return

    setBusyServiceId(service.id)
    setError("")
    setSuccess("")
    try {
      const response = await fetch(
        `/api/admin/services/${encodeURIComponent(service.id)}`,
        {
          method: action === "delete" ? "DELETE" : "PATCH",
          ...(action === "delete"
            ? {}
            : {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
              }),
        }
      )
      const payload = (await response.json()) as AdminActionResponse
      if (!response.ok || !payload.success) {
        throw new Error(
          payload.success ? "Could not update this service." : payload.message
        )
      }

      setSuccess(payload.message)
      await loadServices(filters)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update this service."
      )
    } finally {
      setBusyServiceId("")
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Manage Wedding Services"
        description="Approve pending vendor submissions, moderate published services, and control marketplace availability."
      />

      <form
        onSubmit={handleSearch}
        className={`${adminCardClass} grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_220px_220px]`}
      >
        <label className="relative min-w-0">
          <span className="sr-only">Search services</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#9c8a80]" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by service name or location..."
            className={`${adminInputClass} pl-10`}
          />
        </label>

        <label>
          <span className="sr-only">Filter by service status</span>
          <select
            value={filters.status}
            onChange={(event) =>
              void updateFilter("status", event.target.value)
            }
            className={adminInputClass}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>

        <label>
          <span className="sr-only">Filter by category</span>
          <select
            value={filters.category}
            onChange={(event) =>
              void updateFilter("category", event.target.value)
            }
            className={adminInputClass}
          >
            <option value="all">All Categories</option>
            {result.categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      </form>

      {error && <AdminAlert>{error}</AdminAlert>}
      {success && <AdminAlert tone="success">{success}</AdminAlert>}

      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold text-[#f7f0e8]">
          Service Listings
        </h2>
        <span className="text-sm text-[#9c8a80]">
          {result.total.toLocaleString("en-US")} services
        </span>
      </div>

      {result.items.length === 0 ? (
        <div className={`${adminCardClass} px-6 py-14 text-center`}>
          <CircleAlert className="mx-auto size-6 text-[#9c8a80]" />
          <p className="mt-3 text-sm text-[#9c8a80]">
            {loading
              ? "Loading services..."
              : "No services match these filters."}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {result.items.map((service) => {
            const busy = busyServiceId === service.id

            return (
              <li key={service.id}>
                <article className={`${adminCardClass} p-4 sm:p-5`}>
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                    <div className="relative flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/[0.05] sm:size-24 sm:w-24">
                      {service.imageUrl ? (
                        <Image
                          src={service.imageUrl || SERVICE_FALLBACK_IMAGE}
                          alt={service.serviceName}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      ) : (
                        <Building2 className="size-8 text-[#f0bcbc]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-lg font-semibold text-[#f7f0e8]">
                          {service.serviceName}
                        </h3>
                        <AdminStatusBadge tone={statusTone(service.status)}>
                          {service.status}
                        </AdminStatusBadge>
                      </div>
                      <p className="mt-1 text-sm text-[#e5d9cf]">
                        {service.category} · {formatPrice(service.price)}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-[#9c8a80]">
                        <MapPin className="size-3.5 shrink-0" />
                        {service.location}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9c8a80]">
                        <Store className="size-3.5 shrink-0" />
                        {service.vendorName}
                        {service.vendorEmail && ` (${service.vendorEmail})`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                      {service.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void performAction(service, "approve")}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2f9e63] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#268a55] disabled:opacity-60"
                        >
                          <Check className="size-4" />
                          Approve
                        </button>
                      )}
                      {service.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void performAction(service, "reject")}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-60"
                        >
                          <X className="size-4" />
                          Reject
                        </button>
                      )}
                      {service.status === "approved" && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={service.isActive}
                          aria-label={`${service.isActive ? "Deactivate" : "Activate"} ${service.serviceName}`}
                          disabled={busy}
                          onClick={() =>
                            void performAction(
                              service,
                              service.isActive ? "deactivate" : "activate"
                            )
                          }
                          className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10 disabled:opacity-60"
                        >
                          {service.isActive ? "Active" : "Inactive"}
                          <span
                            aria-hidden="true"
                            className={`relative h-5 w-9 rounded-full transition-colors ${
                              service.isActive ? "bg-[#8e2333]" : "bg-white/25"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform ${
                                service.isActive ? "translate-x-4" : ""
                              }`}
                            />
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void performAction(service, "delete")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#b12c2c] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#c93a3a] disabled:opacity-60"
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      <section className={adminCardClass}>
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
