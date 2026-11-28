import {
  SERVICE_LIMITS,
  isServiceCategory,
  type ApiErrorResponse,
  type ServiceFormData,
  type ServiceListItem,
  type ServiceStatus,
} from "@/app/types/services"
import { isSafeImageUrl } from "@/app/types/images"
import { getAppRole, getSession } from "@/lib/session"

/**
 * Shared plumbing for the `/api/services` route handlers: session gatekeeping,
 * payload validation, and the server-to-server call to Express. The browser
 * only ever talks to our own route handlers — never to the backend directly.
 *
 * Server-only: uses `next/headers` via getSession().
 */

// Express is on the same machine in dev; 8s is generous but keeps the vendor
// from staring at a spinner forever when the backend is down.
const UPSTREAM_TIMEOUT_MS = 8_000

export function apiError(status: number, message: string): Response {
  const body: ApiErrorResponse = { success: false, message }
  return Response.json(body, { status })
}

/**
 * 401/403 when there is no session or the caller is not a vendor; otherwise
 * the verified vendor id. Identity always comes from the session, never from
 * anything the client sends.
 */
export async function requireVendorApi(): Promise<
  { vendorId: string } | Response
> {
  const session = await getSession()

  if (!session) {
    return apiError(401, "You must be signed in to manage your services.")
  }

  // normalizeRole() defaults to "customer", so an unknown role can never pass.
  if (getAppRole(session.user) !== "vendor") {
    return apiError(403, "Only vendor accounts can manage services.")
  }

  return { vendorId: session.user.id }
}

export type ValidationResult =
  { ok: true; data: ServiceFormData } | { ok: false; message: string }

function readTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function validateServicePayload(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, message: "Request body must be a JSON object." }
  }

  const raw = body as Record<string, unknown>

  const serviceName = readTrimmedString(raw.serviceName)
  if (!serviceName) {
    return { ok: false, message: "Service name is required." }
  }
  if (serviceName.length > SERVICE_LIMITS.serviceName) {
    return {
      ok: false,
      message: `Service name must be ${SERVICE_LIMITS.serviceName} characters or fewer.`,
    }
  }

  const category = readTrimmedString(raw.category)
  if (!category) {
    return { ok: false, message: "Service category is required." }
  }
  if (!isServiceCategory(category)) {
    return { ok: false, message: "Please select a valid service category." }
  }

  if (typeof raw.price !== "number" || !Number.isFinite(raw.price)) {
    return { ok: false, message: "Price must be a number." }
  }
  if (raw.price < 0) {
    return { ok: false, message: "Price cannot be negative." }
  }
  if (raw.price > SERVICE_LIMITS.price) {
    return {
      ok: false,
      message: `Price must be ${SERVICE_LIMITS.price} or less.`,
    }
  }

  const location = readTrimmedString(raw.location)
  if (!location) {
    return { ok: false, message: "Location is required." }
  }
  if (location.length > SERVICE_LIMITS.location) {
    return {
      ok: false,
      message: `Location must be ${SERVICE_LIMITS.location} characters or fewer.`,
    }
  }

  const description = readTrimmedString(raw.description)
  if (!description) {
    return { ok: false, message: "Service description is required." }
  }
  if (description.length > SERVICE_LIMITS.description) {
    return {
      ok: false,
      message: `Description must be ${SERVICE_LIMITS.description} characters or fewer.`,
    }
  }

  // Optional listing photo: only a path our upload route produced, or a plain
  // https image, is accepted. `""` means "no photo".
  let imageUrl = ""
  if (raw.imageUrl !== undefined && raw.imageUrl !== null) {
    if (typeof raw.imageUrl !== "string") {
      return { ok: false, message: "Image URL must be text." }
    }

    imageUrl = raw.imageUrl.trim()
    if (imageUrl.length > SERVICE_LIMITS.imageUrl) {
      return { ok: false, message: "Image URL is too long." }
    }
    if (imageUrl && !isSafeImageUrl(imageUrl)) {
      return { ok: false, message: "Please upload a valid image." }
    }
  }

  // Rebuild the payload from scratch so extra client fields (vendorId,
  // status, isActive, createdAt, …) can never reach the backend.
  return {
    ok: true,
    data: {
      serviceName,
      category,
      price: raw.price,
      location,
      description,
      imageUrl,
    },
  }
}

/**
 * Whitelists a raw backend document into a `ServiceListItem`. Anything extra
 * or wrongly typed is dropped rather than trusted, and documents written
 * before `isActive` existed read as active.
 */
export function toServiceListItem(raw: unknown): ServiceListItem | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null

  const record = raw as Record<string, unknown>
  const status: ServiceStatus =
    record.status === "approved" || record.status === "rejected"
      ? record.status
      : "pending"

  const id = typeof record.id === "string" ? record.id.trim() : ""
  const serviceName =
    typeof record.serviceName === "string" ? record.serviceName.trim() : ""
  const location =
    typeof record.location === "string" ? record.location.trim() : ""
  const description =
    typeof record.description === "string" ? record.description : ""
  const price =
    typeof record.price === "number" && Number.isFinite(record.price)
      ? record.price
      : null
  const category =
    typeof record.category === "string" && isServiceCategory(record.category)
      ? record.category
      : null
  const imageUrl =
    typeof record.imageUrl === "string" ? record.imageUrl.trim() : ""

  if (!id || !serviceName || !location || price === null || !category) {
    return null
  }

  return {
    id,
    serviceName,
    category,
    price,
    location,
    description,
    imageUrl: imageUrl && isSafeImageUrl(imageUrl) ? imageUrl : "",
    status,
    isActive: record.isActive !== false,
    createdAt:
      typeof record.createdAt === "string"
        ? record.createdAt
        : new Date(0).toISOString(),
  }
}

/** Reads `{ success, services }` from the backend's list response. */
export function parseServiceList(body: unknown): ServiceListItem[] {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return []
  }

  const services = (body as { services?: unknown }).services
  if (!Array.isArray(services)) return []

  return services
    .map(toServiceListItem)
    .filter((item): item is ServiceListItem => item !== null)
}

/** Reads `{ success, service }` from the backend's single-service response. */
export function parseServiceDetail(body: unknown): ServiceListItem | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null
  }

  return toServiceListItem((body as { service?: unknown }).service)
}

type BackendCallOptions = {
  vendorId: string
  method?: "GET" | "PUT" | "PATCH" | "DELETE" | "POST"
  body?: unknown
}

/**
 * Forwards to Express with the shared server-side secret. Resolves with
 * `{ upstream }` on a 2xx (caller reads the body) or `{ failed }` with a
 * ready-to-send, already-sanitised error Response.
 */
export async function callServicesBackend(
  path: string,
  { vendorId, method = "GET", body }: BackendCallOptions
): Promise<{ upstream: Response } | { failed: Response }> {
  const baseUrl = process.env.API_BASE_URL
  const internalKey = process.env.INTERNAL_API_KEY

  if (!baseUrl || !internalKey) {
    // Configuration problem — log it, but never tell the client which
    // variable is missing.
    console.error(
      "[api/services] API_BASE_URL or INTERNAL_API_KEY is not configured."
    )
    return {
      failed: apiError(
        503,
        "This action is temporarily unavailable. Please try again later."
      ),
    }
  }

  let upstream: Response
  try {
    upstream = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-internal-api-key": internalKey,
        // Identity comes from the verified session, never from the client.
        "x-vendor-id": vendorId,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: "no-store",
    })
  } catch (err) {
    const timedOut =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")

    if (timedOut) {
      console.error("[api/services] upstream request timed out.")
      return {
        failed: apiError(504, "The request timed out. Please try again."),
      }
    }

    // Connection refused / DNS failure — details stay in the server log.
    console.error(
      "[api/services] upstream unreachable:",
      err instanceof Error ? err.message : err
    )
    return {
      failed: apiError(
        502,
        "We could not reach the server. Please try again later."
      ),
    }
  }

  if (!upstream.ok) {
    // 400 (validation) and 404 (unknown service) messages are authored by us
    // and safe to relay; anything else (auth/config/db failures) gets a
    // generic message so internals never reach the browser.
    let upstreamMessage: string | null = null
    if (upstream.status === 400 || upstream.status === 404) {
      try {
        const parsed = (await upstream.json()) as { message?: unknown }
        if (
          typeof parsed.message === "string" &&
          parsed.message.length <= 300 &&
          !/[{}\n]/.test(parsed.message)
        ) {
          upstreamMessage = parsed.message
        }
      } catch {
        // Fall through to the generic message below.
      }
    }

    console.error(`[api/services] upstream responded ${upstream.status}.`)

    if (upstreamMessage) {
      return { failed: apiError(upstream.status, upstreamMessage) }
    }
    if (upstream.status === 401 || upstream.status === 403) {
      // Means our shared key is wrong — a server config issue, not the
      // user's fault, and not something to disclose.
      return {
        failed: apiError(
          503,
          "This action is temporarily unavailable. Please try again later."
        ),
      }
    }
    return {
      failed: apiError(502, "Something went wrong. Please try again later."),
    }
  }

  return { upstream }
}
