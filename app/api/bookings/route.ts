import type {
  BookingApiResponse,
  BookingListApiResponse,
} from "@/app/types/bookings"
import {
  bookingError,
  createBooking,
  listCustomerBookings,
  requireBookingApi,
  validateBookingPayload,
} from "@/lib/bookings"

/**
 * GET   /api/bookings — the caller's own booking requests, newest first.
 * POST  /api/bookings — send a booking request for one service.
 *
 * Both authenticate the session first; identity never comes from the body.
 * Reads and writes go to the shared Mongo client, mirroring the profile
 * routes (the Express backend has no public marketplace endpoints).
 */

export async function GET(): Promise<Response> {
  // 1. Authentication — only the caller's own bookings are ever returned.
  const auth = await requireBookingApi()
  if (auth instanceof Response) return auth

  // 2. Read — scoped by the verified session id, never by a query param.
  const bookings = await listCustomerBookings(auth.userId)

  const body: BookingListApiResponse = { success: true, bookings }
  return Response.json(body, { status: 200 })
}

export async function POST(request: Request): Promise<Response> {
  // 1. Authentication — a signed-in account is required to book.
  const auth = await requireBookingApi()
  if (auth instanceof Response) return auth

  // 2. Content type — we only accept JSON.
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return bookingError(415, "Content-Type must be application/json.")
  }

  // 3. Parse — malformed JSON must not escape as a 500.
  let parsed: unknown
  try {
    parsed = await request.json()
  } catch {
    return bookingError(400, "Request body contains invalid JSON.")
  }

  // 4. Validation — rebuilt from scratch so extra fields are dropped.
  const result = validateBookingPayload(parsed)
  if (!result.ok) {
    return bookingError(400, result.message)
  }

  // 5. Write — the listing snapshot is read from Mongo, not from the client.
  const created = await createBooking(auth, result.data)
  if ("status" in created) {
    return bookingError(created.status, created.message)
  }

  const body: BookingApiResponse = {
    success: true,
    message: "Your booking request has been sent.",
    bookingId: created.bookingId,
  }
  return Response.json(body, { status: 201 })
}
