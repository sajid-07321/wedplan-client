import type {
  ApiSuccessResponse,
  ServiceDetailApiResponse,
} from "@/app/types/services"
import {
  apiError,
  callServicesBackend,
  parseServiceDetail,
  requireVendorApi,
  validateServicePayload,
} from "@/lib/services-api"
import { FREE_ACTIVE_SERVICE_LIMIT } from "@/app/types/subscription"
import { countActiveVendorServices, getVendorPlan } from "@/lib/subscriptions"

/**
 * /api/services/[id] — read, edit, toggle, or delete one of the caller's own
 * services. Same rules as the collection route: session-gated, vendor-only,
 * forwarded to Express with the shared secret; the browser never talks to the
 * backend directly.
 */

type RouteContext = { params: Promise<{ id: string }> }

// Backend ids are Mongo ObjectIds — reject anything else before the hop.
const SERVICE_ID_PATTERN = /^[0-9a-f]{24}$/i

/**
 * Session + id gatekeeping shared by every method. Resolves with the backend
 * path to call, or a ready-to-send error Response.
 */
async function authorize(
  context: RouteContext
): Promise<{ vendorId: string; path: string } | Response> {
  const auth = await requireVendorApi()
  if (auth instanceof Response) return auth

  const { id } = await context.params
  if (!SERVICE_ID_PATTERN.test(id)) {
    return apiError(400, "Invalid service id.")
  }

  return { vendorId: auth.vendorId, path: `/services/${id}` }
}

/** Parses a JSON body without letting malformed input escape as a 500. */
async function readJson(
  request: Request
): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return { ok: false }
  }

  try {
    return { ok: true, value: await request.json() }
  } catch {
    return { ok: false }
  }
}

function messageFrom(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null) {
    const message = (body as { message?: unknown }).message
    if (typeof message === "string" && message.length <= 300) {
      return message
    }
  }
  return fallback
}

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await authorize(context)
  if (auth instanceof Response) return auth

  const call = await callServicesBackend(auth.path, { vendorId: auth.vendorId })
  if ("failed" in call) return call.failed

  const service = parseServiceDetail(await call.upstream.json())
  if (!service) {
    return apiError(404, "Service not found.")
  }

  const body: ServiceDetailApiResponse = { success: true, service }
  return Response.json(body, { status: 200 })
}

export async function PUT(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await authorize(context)
  if (auth instanceof Response) return auth

  const parsed = await readJson(request)
  if (!parsed.ok) {
    return apiError(415, "Content-Type must be application/json.")
  }

  // Same validation as creation, so an edit can never loosen the rules.
  const result = validateServicePayload(parsed.value)
  if (!result.ok) {
    return apiError(400, result.message)
  }

  const call = await callServicesBackend(auth.path, {
    vendorId: auth.vendorId,
    method: "PUT",
    body: result.data,
  })
  if ("failed" in call) return call.failed

  const service = parseServiceDetail(await call.upstream.json())
  if (!service) {
    return apiError(502, "Something went wrong. Please try again later.")
  }

  const body: ServiceDetailApiResponse = {
    success: true,
    message: "Service updated.",
    service,
  }
  return Response.json(body, { status: 200 })
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await authorize(context)
  if (auth instanceof Response) return auth

  const parsed = await readJson(request)
  if (!parsed.ok) {
    return apiError(415, "Content-Type must be application/json.")
  }
  if (
    typeof parsed.value !== "object" ||
    parsed.value === null ||
    Array.isArray(parsed.value)
  ) {
    return apiError(400, "Request body must be a JSON object.")
  }

  // Only availability is toggleable here; approval status stays with admins.
  const { isActive } = parsed.value as { isActive?: unknown }
  if (typeof isActive !== "boolean") {
    return apiError(400, "isActive must be a boolean.")
  }

  // Reactivating a paused listing counts against the Free plan cap, so the
  // same limit enforced on creation applies here.
  if (isActive) {
    const [plan, activeServices] = await Promise.all([
      getVendorPlan(auth.vendorId),
      countActiveVendorServices(auth.vendorId),
    ])

    if (plan === "free" && activeServices >= FREE_ACTIVE_SERVICE_LIMIT) {
      return Response.json(
        {
          success: false,
          code: "SUBSCRIPTION_REQUIRED",
          message: `Your Free plan includes ${FREE_ACTIVE_SERVICE_LIMIT} active services. Pause another service or upgrade to Premium to activate this one.`,
        },
        { status: 403 }
      )
    }
  }

  const call = await callServicesBackend(auth.path, {
    vendorId: auth.vendorId,
    method: "PATCH",
    body: { isActive },
  })
  if ("failed" in call) return call.failed

  const service = parseServiceDetail(await call.upstream.json())
  if (!service) {
    return apiError(502, "Something went wrong. Please try again later.")
  }

  const body: ServiceDetailApiResponse = {
    success: true,
    message: isActive ? "Service is now active." : "Service is now paused.",
    service,
  }
  return Response.json(body, { status: 200 })
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  const auth = await authorize(context)
  if (auth instanceof Response) return auth

  const call = await callServicesBackend(auth.path, {
    vendorId: auth.vendorId,
    method: "DELETE",
  })
  if ("failed" in call) return call.failed

  // The backend already answers with the confirmation text.
  const message = messageFrom(await call.upstream.json(), "Service deleted.")

  const body: ApiSuccessResponse = { success: true, message }
  return Response.json(body, { status: 200 })
}
