import Link from "next/link"
import { Search } from "lucide-react"
import { requireRole } from "@/lib/session"
import { listCustomerBookings } from "@/lib/bookings"
import { BookingCard } from "./booking-card"

/**
 * Customer "My Bookings": every request this account has sent, newest
 * first, with its live status and a cancel action for pending ones.
 */
const CustomerBookingsPage = async () => {
  const session = await requireRole("customer")
  const bookings = await listCustomerBookings(session.user.id)

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <header className="border-b border-white/10 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-[#f7f0e8] sm:text-4xl">
          My Bookings
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9c8a80]">
          View all your submitted booking requests and cancel pending inquiries
          if plans change.
        </p>
      </header>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-12 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#8e2333]/25 text-[#f0bcbc]">
            <Search className="size-5" />
          </span>

          <h2 className="mt-4 font-serif text-xl font-semibold text-[#f7f0e8]">
            No booking requests yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#9c8a80]">
            Find a vendor you love and send your first request — it will show up
            here with its status.
          </p>

          <Link
            href="/services"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#8e2333] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#a52d3f]"
          >
            <Search className="size-4" />
            Browse Services
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <BookingCard booking={booking} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default CustomerBookingsPage
