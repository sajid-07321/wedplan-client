import type {
  ServiceListApiResponse,
  ApiSuccessResponse,
} from "@/app/types/services"
import {
  apiError,
  callServicesBackend,
  parseServiceList,
  requireVendorApi,
  validateServicePayload,
} from "@/lib/services-api"

/**
 * GET   /api/services — the caller's own services, newest first.
 * POST  /api/services — publish a new service (starts as `pending`).
 *
 * Both authenticate the session, then forward to the Express backend using a
 * server-side shared secret. The browser never learns the backend URL or the
 * internal key.
 */

function success(message: string, serviceId?: string): Response {
  const body: ApiSuccessResponse = serviceId
    ? { success: true, message, serviceId }
    : { success: true, message }
  return Response.json(body, { status: 201 })
}

export async function GET(): Promise<Response> {
  // 1. Authentication + authorization — vendor only.
  const auth = await requireVendorApi()
  if (auth instanceof Response) return auth

  // 2. Forward to Express; the vendor id travels in a header we control, so
  //    one account can never read another's services.
  const call = await callServicesBackend("/services", {
    vendorId: auth.vendorId,
  })
  if ("failed" in call) return call.failed

  // 3. Answer with a whitelisted copy of the list. A malformed upstream body
  //    degrades to an empty list rather than leaking raw data.
  const services = parseServiceList(await call.upstream.json())

  const body: ServiceListApiResponse = { success: true, services }
  return Response.json(body, { status: 200 })
}

export async function POST(request: Request): Promise<Response> {
  // 1. Authentication + authorization — vendor only.
  const auth = await requireVendorApi()
  if (auth instanceof Response) return auth

  // 2. Content type — we only accept JSON.
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return apiError(415, "Content-Type must be application/json.")
  }

  // 3. Parse — malformed JSON must not escape as a 500.
  let parsed: unknown
  try {
    parsed = await request.json()
  } catch {
    return apiError(400, "Request body contains invalid JSON.")
  }

  // 4. Validation.
  const result = validateServicePayload(parsed)
  if (!result.ok) {
    return apiError(400, result.message)
  }

  // 5. Forward to Express with the shared server-side secret.
  const call = await callServicesBackend("/services", {
    vendorId: auth.vendorId,
    method: "POST",
    body: result.data,
  })
  if ("failed" in call) return call.failed

  // 6. Success — surface the inserted id when the backend provides one.
  let serviceId: string | undefined
  try {
    const parsedBody = (await call.upstream.json()) as { serviceId?: unknown }
    if (
      typeof parsedBody.serviceId === "string" &&
      parsedBody.serviceId.length <= 64
    ) {
      serviceId = parsedBody.serviceId
    }
  } catch {
    // A missing/odd body is not worth failing an otherwise successful insert.
  }

  return success("Service submitted for review.", serviceId)
}
