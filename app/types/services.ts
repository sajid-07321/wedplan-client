/**
 * Service submission types.
 *
 * `ServiceFormData` is the ONLY shape the browser is allowed to send.
 * `ServiceDocument` is what lands in the `services` collection — it adds the
 * fields that are derived server-side (vendorId, status, createdAt), which the
 * client must never supply.
 */

/** Allowed categories — shared by the form and by both validation layers. */
export const SERVICE_CATEGORIES = [
  "Photography & Videography",
  "Wedding Venue",
  "Catering",
  "Wedding Decoration",
  "Bridal Makeup",
  "Wedding Planning",
  "Music & Entertainment",
  "Other",
] as const

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]

/** Maximum lengths enforced by the API route and re-checked by Express. */
export const SERVICE_LIMITS = {
  serviceName: 120,
  location: 160,
  description: 5000,
  price: 10_000_000,
  imageUrl: 500,
} as const

/** What the client may submit. */
export type ServiceFormData = {
  serviceName: string
  category: ServiceCategory
  price: number
  location: string
  description: string
  /** Listing photo from POST /api/uploads; "" when the vendor skipped it. */
  imageUrl: string
}

/** Admin moderation status for vendor-submitted services. */
export type ServiceStatus = "pending" | "approved" | "rejected"

/** Persisted shape of a document in the `services` collection. */
export type ServiceDocument = ServiceFormData & {
  vendorId: string
  status: ServiceStatus
  /** Availability the vendor toggles from the My Services list. */
  isActive: boolean
  createdAt: Date
}

/**
 * What the list/edit screens render: the document without `vendorId` (the
 * server only ever returns the caller's own services) and with `createdAt`
 * serialised to an ISO string.
 */
export type ServiceListItem = ServiceFormData & {
  id: string
  status: ServiceStatus
  isActive: boolean
  createdAt: string
}

export type ApiSuccessResponse = {
  success: true
  message: string
  serviceId?: string
}

export type ApiErrorResponse = {
  success: false
  message: string
  /** Machine-readable reason the client can branch on (e.g. plan limit). */
  code?: "SUBSCRIPTION_REQUIRED"
}

export type ServiceApiResponse = ApiSuccessResponse | ApiErrorResponse

/** GET /api/services — newest first. */
export type ServiceListApiResponse =
  { success: true; services: ServiceListItem[] } | ApiErrorResponse

/** GET /api/services/[id] and the mutation responses. */
export type ServiceDetailApiResponse =
  | { success: true; message?: string; service: ServiceListItem }
  | ApiErrorResponse

/** Runtime guard so a raw string can be narrowed to `ServiceCategory`. */
export function isServiceCategory(value: string): value is ServiceCategory {
  return (SERVICE_CATEGORIES as readonly string[]).includes(value)
}
