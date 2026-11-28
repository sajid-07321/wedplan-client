import { Inbox } from "lucide-react"
import { requireRole } from "@/lib/session"
import { listVendorBookings } from "@/lib/bookings"
import { VendorBookingCard } from "./booking-request-card"

/**
 * Vendor "Booking Requests": every inquiry sent for one of this vendor's
 * listings, newest first, with accept/reject actions while pending.
 */
const VendorBookingsPage = async () => {
  const session = await requireRole("vendor")
  const bookings = await listVendorBookings(session.user.id)

  const pending = bookings.filter((booking) => booking.status === "pending")

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <header className="border-b border-white/10 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          Booking Requests
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          Review incoming wedding inquiries from couples. Pending requests can
          be accepted or rejected once.
        </p>
      </header>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-12 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#8e2333]/25 text-[#f0bcbc]">
            <Inbox className="size-5" />
          </span>

          <h2 className="mt-4 font-serif text-xl font-semibold text-[#f7f0e8]">
            No booking requests yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#9c8a80]">
            When a couple sends an inquiry for one of your services, it will
            appear here with their event details.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-[#c2b4ab] ring-1 ring-white/10">
              {bookings.length} total
            </span>
            <span className="rounded-full bg-[#fdf6e3] px-3 py-1 text-xs font-semibold text-[#8a6a1f] ring-1 ring-[#e9c46a]/40">
              {pending.length} pending
            </span>
          </div>

          <ul className="space-y-4">
            {bookings.map((booking) => (
              <li key={booking.id}>
                <VendorBookingCard booking={booking} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export default VendorBookingsPage
