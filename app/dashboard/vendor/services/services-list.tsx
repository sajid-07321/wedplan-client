"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CircleAlert, CirclePlus, Store } from "lucide-react"
import type { ServiceListItem } from "@/app/types/services"
import { listservices } from "@/lib/actions/services"
import { Skeleton } from "@/components/ui/skeleton"
import ServiceCard from "./service-card"

/**
 * The vendor's service list: loads once on mount, then mutates in place after
 * a toggle or delete so the page never has to refetch the whole list.
 */
export default function ServicesList() {
  // `null` = still on the first load; that is what separates "loading" from
  // "loaded but empty" and from "first load failed".
  const [services, setServices] = useState<ServiceListItem[] | null>(null)
  const [loadError, setLoadError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoadError("")
      try {
        const items = await listservices()
        if (cancelled) return
        setServices(items)
      } catch (err) {
        if (cancelled) return
        // Keep whatever is already on screen — a failed refresh must not wipe
        // the list. Only a first-load failure leaves `services` null.
        setLoadError(
          err instanceof Error ? err.message : "Something went wrong!"
        )
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const handleUpdated = (updated: ServiceListItem) => {
    setServices(
      (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)) ??
        current
    )
  }

  const handleDeleted = (id: string) => {
    setServices(
      (current) => current?.filter((item) => item.id !== id) ?? current
    )
  }

  const retry = () => setReloadKey((key) => key + 1)

  // First load in flight.
  if (services === null && !loadError) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading services">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Skeleton className="size-20 shrink-0 rounded-xl bg-[#f2ece7] sm:size-24" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <Skeleton className="h-5 w-56 max-w-full rounded-lg bg-[#f2ece7]" />
                <Skeleton className="h-4 w-44 max-w-full rounded-lg bg-[#f2ece7]" />
                <Skeleton className="h-4 w-32 max-w-full rounded-lg bg-[#f2ece7]" />
              </div>
              <Skeleton className="h-9 w-48 rounded-lg bg-[#f2ece7]" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  // First load failed outright — nothing to show but the error.
  if (services === null) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[#e8c9ce] bg-[#fdecec] p-6 text-center"
      >
        <CircleAlert className="mx-auto size-6 text-[#b12c2c]" />
        <p className="mt-3 text-sm text-[#b12c2c]">{loadError}</p>
        <button
          type="button"
          onClick={retry}
          className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-[#dfd4cc] bg-white px-4 text-sm font-medium text-[#2b1414] transition-colors hover:bg-[#faf6f2]"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Non-fatal problem (e.g. a refresh after a failed mutation). */}
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8c9ce] bg-[#fdecec] px-4 py-3"
        >
          <p className="text-sm text-[#b12c2c]">{loadError}</p>
          <button
            type="button"
            onClick={retry}
            className="text-sm font-medium text-[#8e2333] underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {services.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-12 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#8e2333]/25 text-[#f0bcbc]">
            <Store className="size-5" />
          </span>

          <h2 className="mt-4 font-serif text-xl font-semibold text-[#f7f0e8]">
            No services yet
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#9c8a80]">
            Publish your first wedding package to start receiving booking
            requests from couples.
          </p>

          <Link
            href="/dashboard/vendor/services/new"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
          >
            <CirclePlus className="size-4" />
            Add Your First Service
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {services.map((service) => (
            <li key={service.id}>
              <ServiceCard
                service={service}
                onUpdated={handleUpdated}
                onDeleted={handleDeleted}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
