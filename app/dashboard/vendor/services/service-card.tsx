"use client"

import { useState } from "react"
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import {
  Building2,
  Camera,
  ClipboardList,
  Flower2,
  Gem,
  MapPin,
  Music,
  Pencil,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from "lucide-react"
import type { ServiceCategory, ServiceListItem } from "@/app/types/services"
import { deleteservice, toggleservice } from "@/lib/actions/services"
import { cn } from "@/lib/utils"

type CategoryTile = { icon: LucideIcon; tileClassName: string }

/**
 * Services have no photo field yet, so the thumbnail is derived from the
 * category: a tinted tile with the matching icon.
 */
const categoryTiles: Record<ServiceCategory, CategoryTile> = {
  "Photography & Videography": {
    icon: Camera,
    tileClassName: "from-[#43306b] to-[#8e2333]",
  },
  "Wedding Venue": {
    icon: Building2,
    tileClassName: "from-[#274060] to-[#5b8fd6]",
  },
  Catering: {
    icon: UtensilsCrossed,
    tileClassName: "from-[#6b4323] to-[#e9c46a]",
  },
  "Wedding Decoration": {
    icon: Flower2,
    tileClassName: "from-[#27503a] to-[#3f8f5f]",
  },
  "Bridal Makeup": { icon: Gem, tileClassName: "from-[#6b2347] to-[#d16b8e]" },
  "Wedding Planning": {
    icon: ClipboardList,
    tileClassName: "from-[#33366b] to-[#7d86d6]",
  },
  "Music & Entertainment": {
    icon: Music,
    tileClassName: "from-[#6b2331] to-[#b12c2c]",
  },
  Other: { icon: Sparkles, tileClassName: "from-[#3f3a36] to-[#806f65]" },
}

// ServiceStatus only has "pending" today; widen this alongside admin review.
const statusLabels: Record<string, string> = {
  pending: "Pending",
}

type ServiceCardProps = {
  service: ServiceListItem
  onUpdated: (service: ServiceListItem) => void
  onDeleted: (id: string) => void
}

export default function ServiceCard({
  service,
  onUpdated,
  onDeleted,
}: ServiceCardProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const tile = categoryTiles[service.category]
  const TileIcon = tile.icon

  const handleToggle = async () => {
    if (busy) return

    setBusy(true)
    setError("")

    try {
      onUpdated(await toggleservice(service.id, !service.isActive))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong!")
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (busy) return

    const confirmed = window.confirm(
      `Delete "${service.serviceName}"? This cannot be undone.`
    )
    if (!confirmed) return

    setBusy(true)
    setError("")

    try {
      await deleteservice(service.id)
      onDeleted(service.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong!")
      setBusy(false)
    }
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:border-white/20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* Thumbnail */}
        <div
          aria-hidden="true"
          className={cn(
            "flex size-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ring-1 ring-white/10 sm:size-24",
            tile.tileClassName
          )}
        >
          <TileIcon className="size-7 text-white/90" />
        </div>

        {/* Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 className="truncate font-serif text-lg font-semibold text-[#f7f0e8]">
              {service.serviceName}
            </h2>

            <span className="rounded-full bg-[#e9c46a]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#e9c46a] ring-1 ring-[#e9c46a]/30">
              {statusLabels[service.status] ?? service.status}
            </span>
          </div>

          <p className="mt-1 text-sm text-[#c2b4ab]">
            {service.category} •{" "}
            {service.price.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 2,
            })}
          </p>

          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#9c8a80]">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{service.location}</span>
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Availability toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={service.isActive}
            aria-label={`${service.isActive ? "Pause" : "Activate"} ${service.serviceName}`}
            disabled={busy}
            onClick={handleToggle}
            className={cn(
              "inline-flex h-9 items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.04] pr-2.5 pl-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              service.isActive
                ? "text-[#f7f0e8]"
                : "text-[#9c8a80] hover:text-[#f7f0e8]"
            )}
          >
            <span>{service.isActive ? "Active" : "Paused"}</span>
            <span
              aria-hidden="true"
              className={cn(
                "relative h-5 w-9 rounded-full transition-colors",
                service.isActive ? "bg-[#8e2333]" : "bg-white/15"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform",
                  service.isActive && "translate-x-4"
                )}
              />
            </span>
          </button>

          {/* Edit */}
          <Link
            href={`/dashboard/vendor/services/${service.id}/edit`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
          >
            <Pencil className="size-3.5" />
            Edit
          </Link>

          {/* Delete */}
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#b12c2c] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#c93a3a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 className="size-3.5" />
            Delete
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-400"
        >
          {error}
        </p>
      )}
    </article>
  )
}
