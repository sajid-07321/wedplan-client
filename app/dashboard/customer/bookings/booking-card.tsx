"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarDays, Clock, Eye, MapPin, XCircle } from "lucide-react"
import type {
  BookingDetailApiResponse,
  BookingListItem,
  BookingStatus,
} from "@/app/types/bookings"
import { request } from "@/lib/actions/request"
import { cn } from "@/lib/utils"

/**
 * One row of the My Bookings list: listing snapshot, status badge, event
 * details, and (while still pending) the cancel action. Cancelling goes
 * through our own API route, then refreshes the server-rendered list.
 */

const statusStyles: Record<BookingStatus, string> = {
  pending: "bg-[#e9c46a]/15 text-[#e9c46a] ring-[#e9c46a]/30",
  accepted: "bg-[#3f8f5f]/20 text-[#8ad6a8] ring-[#3f8f5f]/35",
  completed: "bg-[#4a90b8]/20 text-[#9fd0ea] ring-[#4a90b8]/35",
  rejected: "bg-[#b12c2c]/15 text-[#f08a8a] ring-[#b12c2c]/35",
  cancelled: "bg-white/10 text-[#9c8a80] ring-white/15",
}

const statusLabel: Record<BookingStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
}

/** "2026-11-18" / ISO timestamp -> "Nov 18, 2026". */
function formatDate(value: string): string {
  const date =
    value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

type BookingCardProps = {
  booking: BookingListItem
}

export function BookingCard({ booking }: BookingCardProps) {
  const router = useRouter()
  const [cancelling, setCancelling] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [imageBroken, setImageBroken] = useState(false)

  async function handleCancel() {
    if (!window.confirm("Cancel this pending booking request?")) return

    setCancelling(true)
    setErrorMessage("")

    try {
      await request<BookingDetailApiResponse>(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel" }),
      })
      // Re-run the server page so the list reflects the new status.
      router.refresh()
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Something went wrong."
      )
      setCancelling(false)
    }
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:border-white/20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* Thumbnail */}
        <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl sm:size-28 sm:w-28">
          {booking.serviceImage && !imageBroken ? (
            <Image
              src={booking.serviceImage}
              alt={booking.serviceTitle}
              fill
              sizes="(max-width: 640px) 100vw, 112px"
              onError={() => setImageBroken(true)}
              className="object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-[#8e2333]/25 text-xs font-semibold text-[#f0bcbc]">
              WedPlan
            </div>
          )}
        </div>

        {/* Details */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-lg leading-snug font-semibold text-[#f7f0e8] sm:text-xl">
              {booking.serviceTitle}
            </h2>

            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1",
                statusStyles[booking.status]
              )}
            >
              {statusLabel[booking.status]}
            </span>
          </div>

          <p className="mt-1.5 text-sm text-[#c2b4ab]">
            Vendor: {booking.vendorName} •{" "}
            {booking.price.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 0,
            })}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#9c8a80]">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5 shrink-0" />
              Event: {formatDate(booking.eventDate)}
            </span>

            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0" />
              {booking.eventLocation}
            </span>

            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5 shrink-0" />
              Requested: {formatDate(booking.createdAt)}
            </span>
          </div>

          {booking.message && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#9c8a80]">
              &ldquo;{booking.message}&rdquo;
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
          <div className="flex gap-2">
            <Link
              href={`/services/${booking.serviceId}`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-4 text-sm font-medium text-[#f7f0e8] transition-colors hover:bg-white/10"
            >
              <Eye className="size-4" />
              Details
            </Link>

            {booking.status === "pending" && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#b12c2c]/40 bg-[#b12c2c]/15 px-4 text-sm font-medium text-[#f08a8a] transition-colors hover:bg-[#b12c2c]/25 disabled:pointer-events-none disabled:opacity-60"
              >
                <XCircle className="size-4" />
                {cancelling ? "Cancelling..." : "Cancel"}
              </button>
            )}
          </div>

          {errorMessage && (
            <p role="alert" className="max-w-56 text-xs text-[#f08a8a]">
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </article>
  )
}
