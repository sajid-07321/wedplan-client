import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { listAdminUsers } from "@/lib/admin"
import { adminApiError, readAdminJson, requireAdminApi } from "@/lib/admin-api"

export async function GET(request: Request): Promise<Response> {
  const admin = await requireAdminApi()
  if (admin instanceof Response) return admin

  const params = new URL(request.url).searchParams
  const page = Number(params.get("page") ?? 1)

  try {
    const result = await listAdminUsers({
      search: params.get("search") ?? "",
      role: params.get("role") ?? "",
      status: params.get("status") ?? "",
      page,
    })
    return Response.json({ success: true, ...result })
  } catch (err) {
    console.error(
      "[admin] user lookup failed:",
      err instanceof Error ? err.message : err
    )
    return adminApiError(503, "User data is temporarily unavailable.")
  }
}

export async function PATCH(request: Request): Promise<Response> {
  const admin = await requireAdminApi()
  if (admin instanceof Response) return admin

  const parsed = await readAdminJson(request)
  if (!parsed.ok) return parsed.response
  if (
    typeof parsed.value !== "object" ||
    parsed.value === null ||
    Array.isArray(parsed.value)
  ) {
    return adminApiError(400, "Request body must be an object.")
  }

  const body = parsed.value as { action?: unknown; userId?: unknown }
  if (
    (body.action !== "block" && body.action !== "unblock") ||
    typeof body.userId !== "string" ||
    !body.userId.trim() ||
    body.userId.length > 64
  ) {
    return adminApiError(400, "Choose a valid user and block action.")
  }
  if (body.action === "block" && body.userId === admin.userId) {
    return adminApiError(
      400,
      "You cannot block your own administrator account."
    )
  }

  try {
    const requestHeaders = await headers()
    if (body.action === "block") {
      await auth.api.banUser({
        headers: requestHeaders,
        body: {
          userId: body.userId,
          banReason: "Blocked by an administrator.",
        },
      })
    } else {
      await auth.api.unbanUser({
        headers: requestHeaders,
        body: { userId: body.userId },
      })
    }

    return Response.json({
      success: true,
      message: body.action === "block" ? "User blocked." : "User unblocked.",
    })
  } catch (err) {
    console.error(
      "[admin] user status update failed:",
      err instanceof Error ? err.message : err
    )
    return adminApiError(503, "Could not update this user status.")
  }
}
