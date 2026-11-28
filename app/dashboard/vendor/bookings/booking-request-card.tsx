"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  CalendarDays,
  Check,
  CheckCheck,
  Mail,
  MapPin,
  User,
  X,
} from "lucide-react"
import type {
  BookingDetailApiResponse,
  BookingListItem,
  BookingStatus,
  VendorBookingAction,
} from "@/app/types/bookings"
import { request } from "@/lib/actions/request"
import { cn } from "@/lib/utils"

const statusStyles: Record<BookingStatus, string> = {
  pending: "bg-[#fdf6e3] text-[#8a6a1f] ring-[#e9c46a]/40",
  accepted: "bg-[#e6f4ec] text-[#2f7d52] ring-[#3f8f5f]/30",
  completed: "bg-[#e8f1fa] text-[#2c6e9e] ring-[#4a90b8]/30",
  rejected: "bg-[#fdecec] text-[#b12c2c] ring-[#b12c2c]/25",
  cancelled: "bg-[#f2efec] text-[#8a7f79] ring-[#d9d0c9]",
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

type VendorBookingCardProps = {
  booking: BookingListItem
}

/**
 * One incoming request. Accept/reject flips the status through our API route
 * and then refreshes the server-rendered list.
 */
export function VendorBookingCard({ booking }: VendorBookingCardProps) {
  const router = useRouter()
  const [busy, setBusy] = useState<VendorBookingAction | null>(null)
  const [errorMessage, setErrorMessage] = useState("")

  async function handleAction(action: VendorBookingAction) {
    if (busy) return

    if (
      action === "reject" &&
      !window.confirm("Reject this booking request?")
    ) {
      return
    }

    setBusy(action)
    setErrorMessage("")

    try {
      await request<BookingDetailApiResponse>(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      })
      // Re-run the server page so the card reflects the new status.
      router.refresh()
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Something went wrong."
      )
      setBusy(null)
    }
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-white/20">
      {/* Title row */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="font-serif text-xl leading-snug font-semibold text-[#f7f0e8]">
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

            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-[#f7f0e8]">
              {booking.price.toLocaleString("en-US", {
                style: "currency",
                currency: "USD",
                maximumFractionDigits: 0,
              })}
            </span>
          </div>

          {/* Couple + event details */}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#c2b4ab]">
            <span className="flex items-center gap-1.5">
              <User className="size-3.5 shrink-0 text-[#9c8a80]" />
              {booking.customerName || "WedPlan customer"}
            </span>

            {booking.customerEmail && (
              <a
                href={`mailto:${booking.customerEmail}`}
                className="flex items-center gap-1.5 transition-colors hover:text-[#8e2333]"
              >
                <Mail className="size-3.5 shrink-0 text-[#9c8a80]" />
                {booking.customerEmail}
              </a>
            )}

            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5 shrink-0 text-[#9c8a80]" />
              Event Date: {formatDate(booking.eventDate)}
            </span>

            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-[#9c8a80]" />
              {booking.eventLocation}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {booking.status === "pending" && (
            <>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleAction("accept")}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2f9e63] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#268a55] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Check className="size-4" />
                {busy === "accept" ? "Accepting..." : "Accept"}
              </button>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => handleAction("reject")}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#d64545] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#c03a3a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <X className="size-4" />
                {busy === "reject" ? "Rejecting..." : "Reject"}
              </button>
            </>
          )}

          {booking.status === "accepted" && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleAction("complete")}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#b9dcc8] bg-[#e6f4ec] px-4 text-sm font-semibold text-[#2f7d52] transition-colors hover:bg-[#d8ecdf] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCheck className="size-4" />
              {busy === "complete" ? "Saving..." : "Mark Completed"}
            </button>
          )}
        </div>
      </div>

      {/* Couple's note */}
      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <p className="text-sm leading-relaxed text-[#c2b4ab]">
          <span className="font-medium text-[#f7f0e8]">
            Couple&apos;s Note:
          </span>{" "}
          {booking.message || "No note provided."}
        </p>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[#e8c9ce] bg-[#fdecec] px-3 py-2 text-sm text-[#b12c2c]"
        >
          {errorMessage}
        </p>
      )}
    </article>
  )
}
