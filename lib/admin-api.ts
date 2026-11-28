import { getAppRole, getSession } from "@/lib/session"

export function adminApiError(status: number, message: string): Response {
  return Response.json({ success: false, message }, { status })
}

export async function requireAdminApi(): Promise<
  { userId: string } | Response
> {
  const session = await getSession()
  if (!session) {
    return adminApiError(
      401,
      "You must be signed in to access the Admin Panel."
    )
  }
  if (getAppRole(session.user) !== "admin") {
    return adminApiError(403, "Only administrators can access this resource.")
  }
  return { userId: session.user.id }
}

export async function readAdminJson(
  request: Request
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: adminApiError(415, "Content-Type must be application/json."),
    }
  }

  try {
    return { ok: true, value: await request.json() }
  } catch {
    return {
      ok: false,
      response: adminApiError(400, "Request body contains invalid JSON."),
    }
  }
}
