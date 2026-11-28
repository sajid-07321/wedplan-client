import { revalidatePath } from "next/cache"
import { ObjectId } from "mongodb"
import { adminApiError, readAdminJson, requireAdminApi } from "@/lib/admin-api"
import { mongoDb } from "@/lib/auth"

type RouteContext = { params: Promise<{ id: string }> }

function serviceIdFilter(id: string) {
  const clauses: Record<string, unknown>[] = [{ _id: id }]
  if (ObjectId.isValid(id)) clauses.push({ _id: new ObjectId(id) })
  return { $or: clauses }
}

async function getServiceId(context: RouteContext): Promise<string | Response> {
  const { id } = await context.params
  if (!/^[0-9a-f]{24}$/i.test(id)) {
    return adminApiError(400, "Invalid service id.")
  }
  return id
}

function refreshMarketplace() {
  revalidatePath("/", "page")
  revalidatePath("/services", "page")
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<Response> {
  const admin = await requireAdminApi()
  if (admin instanceof Response) return admin

  const id = await getServiceId(context)
  if (id instanceof Response) return id

  const parsed = await readAdminJson(request)
  if (!parsed.ok) return parsed.response
  if (
    typeof parsed.value !== "object" ||
    parsed.value === null ||
    Array.isArray(parsed.value)
  ) {
    return adminApiError(400, "Request body must be an object.")
  }

  const action = (parsed.value as { action?: unknown }).action
  if (
    action !== "approve" &&
    action !== "reject" &&
    action !== "activate" &&
    action !== "deactivate"
  ) {
    return adminApiError(400, "Choose a valid service action.")
  }

  try {
    const services = mongoDb.collection("services")
    const idFilter = serviceIdFilter(id)
    const existing = await services.findOne(idFilter)
    if (!existing) return adminApiError(404, "Service not found.")

    let update: Record<string, unknown>
    let filter: Record<string, unknown> = idFilter
    switch (action) {
      case "approve":
        update = { status: "approved", updatedAt: new Date() }
        break
      case "reject":
        update = {
          status: "rejected",
          isActive: false,
          updatedAt: new Date(),
        }
        break
      case "activate":
      case "deactivate":
        if (existing.status !== undefined && existing.status !== "approved") {
          return adminApiError(
            409,
            "Only approved services can be activated or paused."
          )
        }
        filter = {
          $and: [
            idFilter,
            { $or: [{ status: "approved" }, { status: { $exists: false } }] },
          ],
        }
        update = {
          isActive: action === "activate",
          updatedAt: new Date(),
        }
        break
    }

    const result = await services.updateOne(filter, { $set: update })
    if (result.matchedCount === 0) {
      return adminApiError(409, "This service changed; refresh and try again.")
    }

    refreshMarketplace()
    const message = {
      approve: "Service approved.",
      reject: "Service rejected.",
      activate: "Service activated.",
      deactivate: "Service deactivated.",
    }[action]
    return Response.json({ success: true, message })
  } catch (err) {
    console.error(
      "[admin] service update failed:",
      err instanceof Error ? err.message : err
    )
    return adminApiError(503, "Could not update this service.")
  }
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<Response> {
  const admin = await requireAdminApi()
  if (admin instanceof Response) return admin

  const id = await getServiceId(context)
  if (id instanceof Response) return id

  try {
    const result = await mongoDb
      .collection("services")
      .deleteOne(serviceIdFilter(id))
    if (result.deletedCount === 0) {
      return adminApiError(404, "Service not found.")
    }

    refreshMarketplace()
    return Response.json({ success: true, message: "Service deleted." })
  } catch (err) {
    console.error(
      "[admin] service deletion failed:",
      err instanceof Error ? err.message : err
    )
    return adminApiError(503, "Could not delete this service.")
  }
}
