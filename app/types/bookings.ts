/**
 * Booking request types.
 *
 * `BookingCreateFormData` is the ONLY shape the browser is allowed to send.
 * The listing snapshot (title, vendor, price, image) is copied server-side
 * from the service document when the request is created, so the client can
 * never dictate what the My Bookings screen shows.
 */

/** Maximum lengths enforced by the API route. */
export const BOOKING_LIMITS = {
  eventLocation: 160,
  message: 1000,
} as const

/** Lifecycle: customers create `pending`, vendors respond, work finishes. */
export const BOOKING_STATUSES = [
  "pending",
  "accepted",
  "completed",
  "rejected",
  "cancelled",
] as const

export type BookingStatus = (typeof BOOKING_STATUSES)[number]

/**
 * Statuses that count as an OPEN engagement with the vendor. While a
 * customer has one of these for a service, they may not send another
 * request for the same service — one open booking per customer per
 * service. The terminal statuses (rejected, cancelled, completed) free
 * them to book again.
 */
export const OPEN_BOOKING_STATUSES = ["pending", "accepted"] as const

/**
 * What a vendor may do to an incoming request on one of their services:
 * accept or decline it while it is pending, then mark it complete once
 * the work is done. Customers never use these — they cancel instead.
 */
export const VENDOR_BOOKING_ACTIONS = ["accept", "reject", "complete"] as const

export type VendorBookingAction = (typeof VENDOR_BOOKING_ACTIONS)[number]

/** Runtime guard so a raw string can be narrowed to a vendor action. */
export function isVendorBookingAction(
  value: unknown
): value is VendorBookingAction {
  return (
    typeof value === "string" &&
    (VENDOR_BOOKING_ACTIONS as readonly string[]).includes(value)
  )
}

/** What the client may submit. */
export type BookingCreateFormData = {
  serviceId: string
  /** Calendar date as `YYYY-MM-DD`. */
  eventDate: string
  eventLocation: string
  message?: string
}

/**
 * What the My Bookings screen renders: the document with its id serialised
 * and every field the card displays already denormalised onto it.
 */
export type BookingListItem = {
  id: string
  serviceId: string
  serviceTitle: string
  serviceImage: string
  serviceCategory: string
  vendorName: string
  price: number
  eventDate: string
  eventLocation: string
  message: string
  status: BookingStatus
  customerName: string
  customerEmail: string
  /** ISO timestamp of when the request was sent. */
  createdAt: string
}

export type ApiSuccessResponse = {
  success: true
  message: string
  bookingId?: string
}

export type ApiErrorResponse = {
  success: false
  message: string
}

export type BookingApiResponse = ApiSuccessResponse | ApiErrorResponse

/** GET /api/bookings — newest first. */
export type BookingListApiResponse =
  { success: true; bookings: BookingListItem[] } | ApiErrorResponse

/** PATCH /api/bookings/[id] — the updated booking. */
export type BookingDetailApiResponse =
  | { success: true; message: string; booking: BookingListItem }
  | ApiErrorResponse

/** Runtime guard so a raw string can be narrowed to a `BookingStatus`. */
export function isBookingStatus(value: unknown): value is BookingStatus {
  return (
    typeof value === "string" &&
    (BOOKING_STATUSES as readonly string[]).includes(value)
  )
}
