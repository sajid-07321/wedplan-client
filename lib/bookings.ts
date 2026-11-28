import { MongoServerError, ObjectId } from "mongodb"
import { mongoDb } from "@/lib/auth"
import { getSession } from "@/lib/session"
import {
  BOOKING_LIMITS,
  OPEN_BOOKING_STATUSES,
  isBookingStatus,
  type BookingCreateFormData,
  type BookingListItem,
  type VendorBookingAction,
} from "@/app/types/bookings"
import { getPublicService } from "@/lib/public-services"

/**
 * Server-side plumbing for the `/api/bookings` routes plus the My Bookings
 * screen: session gatekeeping, payload validation, and the write to the
 * `bookings` collection.
 *
 * A booking stores a snapshot of the listing it was sent for (title, vendor,
 * price, image) so the customer's list keeps rendering even if the vendor
 * later edits or removes the package. Identity always comes from the session.
 *
 * Server-only: uses getSession() (next/headers) and the shared Mongo client.
 */

export function bookingError(status: number, message: string): Response {
  return Response.json({ success: false, message }, { status })
}

export type BookingCustomer = {
  userId: string
  userName: string
  userEmail: string
}

/** 401 when there is no session; otherwise the verified identity. */
export async function requireBookingApi(): Promise<BookingCustomer | Response> {
  const session = await getSession()

  if (!session) {
    return bookingError(401, "You must be signed in to request a booking.")
  }

  return {
    userId: session.user.id,
    userName: session.user.name,
    userEmail: session.user.email,
  }
}

export type BookingValidation =
  { ok: true; data: BookingCreateFormData } | { ok: false; message: string }

/** Today as `YYYY-MM-DD` in server-local time, for the past-date check. */
function todayIso(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function readTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Whitelists a raw request body into the fields we are willing to write.
 * Extra fields (userId, status, vendorName, …) are dropped rather than
 * trusted — the listing snapshot comes from Mongo, not from the client.
 */
export function validateBookingPayload(body: unknown): BookingValidation {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, message: "Request body must be a JSON object." }
  }

  const raw = body as Record<string, unknown>

  const serviceId = readTrimmedString(raw.serviceId)
  if (!serviceId || !/^[0-9a-f]{24}$/i.test(serviceId)) {
    return { ok: false, message: "Invalid service id." }
  }

  const eventDate = readTrimmedString(raw.eventDate)
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    return { ok: false, message: "Please choose an event date." }
  }

  // Rejects impossible dates such as 2026-02-30 as well as malformed input.
  const parsed = new Date(`${eventDate}T00:00:00Z`)
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== eventDate
  ) {
    return { ok: false, message: "Please choose a valid event date." }
  }

  if (eventDate < todayIso()) {
    return { ok: false, message: "The event date cannot be in the past." }
  }

  const eventLocation = readTrimmedString(raw.eventLocation)
  if (!eventLocation) {
    return { ok: false, message: "Event location or venue is required." }
  }
  if (eventLocation.length > BOOKING_LIMITS.eventLocation) {
    return {
      ok: false,
      message: `Event location must be ${BOOKING_LIMITS.eventLocation} characters or fewer.`,
    }
  }

  let message: string | undefined
  if (raw.message !== undefined && raw.message !== null) {
    if (typeof raw.message !== "string") {
      return { ok: false, message: "Additional message must be text." }
    }
    const trimmed = raw.message.trim()
    if (trimmed.length > BOOKING_LIMITS.message) {
      return {
        ok: false,
        message: `Additional message must be ${BOOKING_LIMITS.message} characters or fewer.`,
      }
    }
    if (trimmed.length > 0) message = trimmed
  }

  return {
    ok: true,
    data: message
      ? { serviceId, eventDate, eventLocation, message }
      : { serviceId, eventDate, eventLocation },
  }
}

/** Whitelists a stored document into what the My Bookings card renders. */
function toBookingListItem(raw: unknown): BookingListItem | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null

  const record = raw as Record<string, unknown>

  const id = record._id instanceof ObjectId ? record._id.toHexString() : ""
  const serviceId =
    typeof record.serviceId === "string" ? record.serviceId.trim() : ""
  const serviceTitle =
    typeof record.serviceTitle === "string" ? record.serviceTitle.trim() : ""
  const eventDate =
    typeof record.eventDate === "string" ? record.eventDate.trim() : ""
  const eventLocation =
    typeof record.eventLocation === "string" ? record.eventLocation.trim() : ""

  if (!id || !serviceId || !serviceTitle || !eventDate || !eventLocation) {
    return null
  }

  const price =
    typeof record.price === "number" && Number.isFinite(record.price)
      ? record.price
      : 0

  const createdAt =
    record.createdAt instanceof Date
      ? record.createdAt.toISOString()
      : typeof record.createdAt === "string"
        ? record.createdAt
        : new Date(0).toISOString()

  return {
    id,
    serviceId,
    serviceTitle,
    serviceImage:
      typeof record.serviceImage === "string" ? record.serviceImage : "",
    serviceCategory:
      typeof record.serviceCategory === "string" ? record.serviceCategory : "",
    vendorName:
      typeof record.vendorName === "string" && record.vendorName.trim()
        ? record.vendorName.trim()
        : "WedPlan Vendor",
    price,
    eventDate,
    eventLocation,
    message: typeof record.message === "string" ? record.message : "",
    // Unknown/legacy status reads as pending rather than rendering blank.
    status: isBookingStatus(record.status) ? record.status : "pending",
    customerName:
      typeof record.customerName === "string" ? record.customerName : "",
    customerEmail:
      typeof record.customerEmail === "string" ? record.customerEmail : "",
    createdAt,
  }
}

export type BookingFailure = { status: number; message: string }

/** Shown whenever an open booking already exists for the same service. */
const DUPLICATE_BOOKING_MESSAGE =
  "You already have an open booking request for this service. Track or cancel it from My Bookings."

/**
 * The customer's current booking for `serviceId`, if the engagement is
 * still open (pending or accepted). One open booking per customer per
 * service — terminal statuses (completed, rejected, cancelled) release
 * the service so it can be requested again.
 */
export async function findOpenBooking(
  userId: string,
  serviceId: string
): Promise<BookingListItem | null> {
  try {
    const doc = await mongoDb.collection("bookings").findOne(
      {
        userId,
        serviceId,
        status: { $in: [...OPEN_BOOKING_STATUSES] },
      },
      { sort: { createdAt: -1 } }
    )

    return doc ? toBookingListItem(doc) : null
  } catch (err) {
    console.error(
      "[bookings] open-booking lookup failed:",
      err instanceof Error ? err.message : err
    )
    return null
  }
}

/**
 * Partial unique index: at most one open (pending/accepted) booking per
 * customer per service, enforced by Mongo itself so two simultaneous
 * submits cannot both slip past the pre-insert check. Memoised per
 * process; if creation fails (e.g. legacy duplicates) we log and carry
 * on — the check in createBooking still applies.
 */
let bookingIndexReady: Promise<void> | null = null

function ensureBookingIndex(): Promise<void> {
  bookingIndexReady ??= mongoDb
    .collection("bookings")
    .createIndex(
      { userId: 1, serviceId: 1 },
      {
        unique: true,
        name: "uniq_open_booking_per_service",
        partialFilterExpression: {
          status: { $in: [...OPEN_BOOKING_STATUSES] },
        },
      }
    )
    .then(() => undefined)
    .catch((err: unknown) => {
      console.error(
        "[bookings] could not ensure unique open-booking index:",
        err instanceof Error ? err.message : err
      )
    })

  return bookingIndexReady
}

/** The signed-in customer's requests, newest first. */
export async function listCustomerBookings(
  userId: string
): Promise<BookingListItem[]> {
  try {
    const docs = await mongoDb
      .collection("bookings")
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray()

    return docs
      .map(toBookingListItem)
      .filter((item): item is BookingListItem => item !== null)
  } catch (err) {
    console.error(
      "[bookings] could not load bookings:",
      err instanceof Error ? err.message : err
    )
    return []
  }
}

/**
 * Stores a new request as `pending`, snapshotting the listing it targets.
 * Resolves with the new id, or a status/message the route can relay.
 */
export async function createBooking(
  customer: BookingCustomer,
  data: BookingCreateFormData
): Promise<{ bookingId: string } | BookingFailure> {
  const service = await getPublicService(data.serviceId)
  if (!service) {
    return { status: 404, message: "That service is no longer available." }
  }

  // One open booking per customer per service: refuse before writing when
  // an earlier request for this listing is still pending or accepted.
  const existing = await findOpenBooking(customer.userId, service.id)
  if (existing) {
    return { status: 409, message: DUPLICATE_BOOKING_MESSAGE }
  }

  // Guards the race the check above cannot see (two tabs submitting at
  // once) — the partial unique index rejects the second insert.
  await ensureBookingIndex()

  try {
    const result = await mongoDb.collection("bookings").insertOne({
      userId: customer.userId,
      customerName: customer.userName,
      customerEmail: customer.userEmail,
      serviceId: service.id,
      serviceTitle: service.title,
      serviceImage: service.imageUrl,
      serviceCategory: service.category,
      vendorId: service.vendorId,
      vendorName: service.vendorName || "WedPlan Vendor",
      price: service.price,
      eventDate: data.eventDate,
      eventLocation: data.eventLocation,
      message: data.message ?? "",
      status: "pending",
      createdAt: new Date(),
    })

    return { bookingId: String(result.insertedId) }
  } catch (err) {
    // E11000 = the unique index caught a simultaneous duplicate submit.
    if (err instanceof MongoServerError && err.code === 11000) {
      return { status: 409, message: DUPLICATE_BOOKING_MESSAGE }
    }

    console.error(
      "[bookings] insert failed:",
      err instanceof Error ? err.message : err
    )
    return {
      status: 503,
      message: "We could not send your booking request. Please try again.",
    }
  }
}

/** Ids of every listing owned by this vendor, as booking snapshots store them. */
async function listOwnedServiceIds(vendorId: string): Promise<string[]> {
  try {
    const docs = await mongoDb
      .collection("services")
      .find({ vendorId })
      .project({ _id: 1 })
      .toArray()

    return docs
      .map((doc) =>
        doc._id instanceof ObjectId ? doc._id.toHexString() : String(doc._id)
      )
      .filter(Boolean)
  } catch (err) {
    console.error(
      "[bookings] owned-service lookup failed:",
      err instanceof Error ? err.message : err
    )
    return []
  }
}

/**
 * Incoming requests for this vendor's listings, newest first. Bookings are
 * matched by the vendor id snapshot when present, and by service ownership
 * for requests created before that snapshot existed.
 */
export async function listVendorBookings(
  vendorId: string
): Promise<BookingListItem[]> {
  const serviceIds = await listOwnedServiceIds(vendorId)
  const clauses: object[] = [{ vendorId }]
  if (serviceIds.length > 0) clauses.push({ serviceId: { $in: serviceIds } })

  try {
    const docs = await mongoDb
      .collection("bookings")
      .find({ $or: clauses })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray()

    return docs
      .map(toBookingListItem)
      .filter((item): item is BookingListItem => item !== null)
  } catch (err) {
    console.error(
      "[bookings] could not load vendor bookings:",
      err instanceof Error ? err.message : err
    )
    return []
  }
}

/** True when the booking belongs to a listing this vendor owns. */
async function vendorOwnsBooking(
  vendorId: string,
  booking: Record<string, unknown>
): Promise<boolean> {
  if (booking.vendorId === vendorId) return true

  const serviceId =
    typeof booking.serviceId === "string" ? booking.serviceId.trim() : ""
  if (!serviceId) return false

  const idClauses: object[] = [{ _id: serviceId }]
  if (ObjectId.isValid(serviceId)) {
    idClauses.push({ _id: new ObjectId(serviceId) })
  }

  try {
    const service = await mongoDb
      .collection("services")
      .findOne({ vendorId, $or: idClauses })

    return service !== null
  } catch (err) {
    console.error(
      "[bookings] ownership check failed:",
      err instanceof Error ? err.message : err
    )
    return false
  }
}

/**
 * Accept, reject, or complete one of the vendor's incoming requests.
 * Ownership is checked against the service document, so a vendor can never
 * act on another vendor's booking even with a valid id.
 */
export async function updateVendorBooking(
  vendorId: string,
  bookingId: string,
  action: VendorBookingAction
): Promise<{ booking: BookingListItem } | BookingFailure> {
  if (!/^[0-9a-f]{24}$/i.test(bookingId)) {
    return { status: 400, message: "Invalid booking id." }
  }

  const _id = new ObjectId(bookingId)

  try {
    const doc = await mongoDb.collection("bookings").findOne({ _id })
    if (!doc) {
      return { status: 404, message: "Booking not found." }
    }

    const record = doc as Record<string, unknown>
    if (!(await vendorOwnsBooking(vendorId, record))) {
      return { status: 404, message: "Booking not found." }
    }

    const requiredStatus = action === "complete" ? "accepted" : "pending"
    if (record.status !== requiredStatus) {
      return {
        status: 409,
        message:
          action === "complete"
            ? "Only accepted bookings can be marked completed."
            : "Only pending requests can be accepted or rejected.",
      }
    }

    const nextStatus =
      action === "accept"
        ? "accepted"
        : action === "reject"
          ? "rejected"
          : "completed"

    const updated = await mongoDb
      .collection("bookings")
      .findOneAndUpdate(
        { _id, status: requiredStatus },
        { $set: { status: nextStatus, updatedAt: new Date() } },
        { returnDocument: "after" }
      )

    const booking = updated ? toBookingListItem(updated) : null
    if (!booking) {
      return { status: 409, message: "This request has already been updated." }
    }

    return { booking }
  } catch (err) {
    console.error(
      "[bookings] vendor update failed:",
      err instanceof Error ? err.message : err
    )
    return {
      status: 503,
      message: "We could not update that booking. Please try again.",
    }
  }
}

/** Flips a pending request to `cancelled` — only its owner may do this. */
export async function cancelBooking(
  userId: string,
  bookingId: string
): Promise<{ booking: BookingListItem } | BookingFailure> {
  if (!/^[0-9a-f]{24}$/i.test(bookingId)) {
    return { status: 400, message: "Invalid booking id." }
  }

  const _id = new ObjectId(bookingId)

  try {
    const doc = await mongoDb.collection("bookings").findOne({ _id, userId })
    if (!doc) {
      return { status: 404, message: "Booking not found." }
    }
    if (doc.status !== "pending") {
      return {
        status: 409,
        message: "Only pending bookings can be cancelled.",
      }
    }

    const updated = await mongoDb
      .collection("bookings")
      .findOneAndUpdate(
        { _id, userId, status: "pending" },
        { $set: { status: "cancelled", updatedAt: new Date() } },
        { returnDocument: "after" }
      )

    const booking = updated ? toBookingListItem(updated) : null
    if (!booking) {
      return { status: 404, message: "Booking not found." }
    }

    return { booking }
  } catch (err) {
    console.error(
      "[bookings] cancel failed:",
      err instanceof Error ? err.message : err
    )
    return {
      status: 503,
      message: "We could not cancel that booking. Please try again.",
    }
  }
}
