import Link from "next/link"
import { CalendarCheck, Clock, MapPin } from "lucide-react"
import type { BookingListItem } from "@/app/types/bookings"

/**
 * Shown in place of the "Request a Booking" card when the signed-in
 * customer already has an open (pending or accepted) booking for this
 * service — one open booking per customer per service, so the form would
 * only ever be refused. Links to My Bookings, where the pending request
 * can be tracked or cancelled to free the service up again.
 */

/** "2026-11-18" -> "Nov 18, 2026". */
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

type ExistingBookingNoticeProps = {
  booking: BookingListItem
}

export function ExistingBookingNotice({ booking }: ExistingBookingNoticeProps) {
  const accepted = booking.status === "accepted"

  return (
    <div className="rounded-2xl border border-[#eae4de] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
      <span className="flex size-12 items-center justify-center rounded-full bg-[#e7f4ec]">
        <CalendarCheck className="size-6 text-[#3f8f5f]" />
      </span>

      <h2 className="mt-4 font-serif text-xl font-semibold text-[#2b1414]">
        {accepted ? "Booking already accepted" : "Request already sent"}
      </h2>

      <p className="mt-2 text-sm leading-relaxed text-[#6b625d]">
        {accepted
          ? "The vendor has already accepted your booking for this service. Manage the details from your bookings page."
          : "Your request for this service is awaiting the vendor's response. You can't send another one while this request is open."}
      </p>

      <dl className="mt-4 space-y-2 rounded-xl border border-[#f0e7e2] bg-[#fdfaf8] p-4 text-sm">
        <div className="flex items-center gap-2 text-[#6b625d]">
          <Clock className="size-4 shrink-0 text-[#8e2333]" />
          <dt className="sr-only">Status</dt>
          <dd className="capitalize">
            {booking.status} since {formatDate(booking.createdAt)}
          </dd>
        </div>

        <div className="flex items-center gap-2 text-[#6b625d]">
          <CalendarCheck className="size-4 shrink-0 text-[#8e2333]" />
          <dt className="sr-only">Event date</dt>
          <dd>Event on {formatDate(booking.eventDate)}</dd>
        </div>

        <div className="flex items-center gap-2 text-[#6b625d]">
          <MapPin className="size-4 shrink-0 text-[#8e2333]" />
          <dt className="sr-only">Location</dt>
          <dd className="truncate">{booking.eventLocation}</dd>
        </div>
      </dl>

      <p className="mt-4 text-xs leading-relaxed text-[#8a7f79]">
        Changed your plans? Cancel the open request from My Bookings and you can
        book this service again.
      </p>

      <Link
        href="/dashboard/customer/bookings"
        className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#8e2333] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(142,35,51,0.8)] transition-colors hover:bg-[#6d1a28]"
      >
        View My Bookings
      </Link>
    </div>
  )
}
