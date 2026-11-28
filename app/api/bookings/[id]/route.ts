import type { BookingDetailApiResponse } from "@/app/types/bookings"
import { isVendorBookingAction } from "@/app/types/bookings"
import {
  bookingError,
  cancelBooking,
  requireBookingApi,
  updateVendorBooking,
} from "@/lib/bookings"
import { getAppRole, getSession } from "@/lib/session"

/**
 * PATCH /api/bookings/[id]
 *
 * Customers cancel their own pending request; vendors accept, reject, or
 * complete a request for one of their listings. The booking id is always
 * matched together with the caller's identity, so an account can never touch
 * somebody else's request.
 */

type RouteContext = { params: Promise<{ id: string }> }

const vendorMessages = {
  accept: "Booking request accepted.",
  reject: "Booking request rejected.",
  complete: "Booking marked as completed.",
} as const

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  // 1. Content type — we only accept JSON.
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return bookingError(415, "Content-Type must be application/json.")
  }

  // 2. Parse — malformed JSON must not escape as a 500.
  let parsed: unknown
  try {
    parsed = await request.json()
  } catch {
    return bookingError(400, "Request body contains invalid JSON.")
  }

  const action =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as { action?: unknown }).action
      : undefined

  const { id } = await context.params

  // 3. Customer cancellation.
  if (action === "cancel") {
    const auth = await requireBookingApi()
    if (auth instanceof Response) return auth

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

  // 4. Vendor response to an incoming request.
  if (isVendorBookingAction(action)) {
    const session = await getSession()
    if (!session) {
      return bookingError(401, "You must be signed in to manage bookings.")
    }
    if (getAppRole(session.user) !== "vendor") {
      return bookingError(403, "Only vendor accounts can respond to requests.")
    }

    const result = await updateVendorBooking(session.user.id, id, action)
    if ("status" in result) {
      return bookingError(result.status, result.message)
    }

    const body: BookingDetailApiResponse = {
      success: true,
      message: vendorMessages[action],
      booking: result.booking,
    }
    return Response.json(body, { status: 200 })
  }

  // 5. Anything else is a client bug.
  return bookingError(400, "Unsupported booking action.")
}
