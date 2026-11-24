import type { BookingDetailApiResponse } from "@/app/types/bookings"
import { bookingError, cancelBooking, requireBookingApi } from "@/lib/bookings"

/**
 * PATCH /api/bookings/[id] — cancel one of the caller's own pending requests.
 *
 * The booking id is matched together with the session's user id, so an
 * account can never touch somebody else's request.
 */

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  // 1. Authentication — identity comes from the session, not the body.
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

  // 4. Only cancelling exists today; anything else is a client bug.
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed) ||
    (parsed as { action?: unknown }).action !== "cancel"
  ) {
    return bookingError(400, "Unsupported booking action.")
  }

  // 5. Ownership + state check, then the status flip.
  const { id } = await context.params
  const result = await cancelBooking(auth.userId, id)
  if ("status" in result) {
    return bookingError(result.status, result.message)
  }

  const body: BookingDetailApiResponse = {
    success: true,
    message: "Your booking request has been cancelled.",
    booking: result.booking,
  }
  return Response.json(body, { status: 200 })
}
