import { listAdminServices } from "@/lib/admin"
import { adminApiError, requireAdminApi } from "@/lib/admin-api"

export async function GET(request: Request): Promise<Response> {
  const admin = await requireAdminApi()
  if (admin instanceof Response) return admin

  const params = new URL(request.url).searchParams

  try {
    const result = await listAdminServices({
      search: params.get("search") ?? "",
      status: params.get("status") ?? "",
      category: params.get("category") ?? "all",
      page: Number(params.get("page") ?? 1),
    })
    return Response.json({ success: true, ...result })
  } catch (err) {
    console.error(
      "[admin] service lookup failed:",
      err instanceof Error ? err.message : err
    )
    return adminApiError(503, "Service data is temporarily unavailable.")
  }
}
