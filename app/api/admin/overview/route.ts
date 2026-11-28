import { getAdminOverview } from "@/lib/admin"
import { adminApiError, requireAdminApi } from "@/lib/admin-api"

export async function GET(): Promise<Response> {
  const admin = await requireAdminApi()
  if (admin instanceof Response) return admin

  try {
    return Response.json({
      success: true,
      stats: await getAdminOverview(),
    })
  } catch (err) {
    console.error(
      "[admin] overview lookup failed:",
      err instanceof Error ? err.message : err
    )
    return adminApiError(503, "Admin overview data is temporarily unavailable.")
  }
}
