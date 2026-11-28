import type {
  ApiSuccessResponse,
  ServiceApiResponse,
  ServiceDetailApiResponse,
  ServiceFormData,
  ServiceListItem,
  ServiceListApiResponse,
} from "@/app/types/services"
import type { ImageUploadApiResponse } from "@/app/types/images"
import { request } from "@/lib/actions/request"

/**
 * Each function here talks to one of our own route handlers, which forward to
 * the Express backend. The browser never talks to the backend directly, and
 * never sees its URL or the internal key.
 *
 * All of them throw `Error(message)` with a user-presentable message.
 */

/** Publishes a new service — it is stored under the signed-in vendor. */
export const addservices = (
  data: ServiceFormData
): Promise<ApiSuccessResponse> =>
  request<ServiceApiResponse>("/api/services", {
    method: "POST",
    body: JSON.stringify(data),
  })

/** Uploads a listing photo and returns the URL to store on the service. */
export const uploadservicephoto = async (file: File): Promise<string> => {
  const formData = new FormData()
  formData.set("file", file)

  const body = await request<ImageUploadApiResponse>("/api/uploads", {
    method: "POST",
    body: formData,
  })

  return body.url
}

/** The signed-in vendor's own services, newest first. */
export const listservices = async (): Promise<ServiceListItem[]> => {
  const body = await request<ServiceListApiResponse>("/api/services")
  return body.services
}

/** One service owned by the signed-in vendor (used by the edit screen). */
export const getservice = async (id: string): Promise<ServiceListItem> => {
  const body = await request<ServiceDetailApiResponse>(`/api/services/${id}`)
  return body.service
}

/** Saves edited service details. */
export const updateservice = async (
  id: string,
  data: ServiceFormData
): Promise<ServiceListItem> => {
  const body = await request<ServiceDetailApiResponse>(`/api/services/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  })
  return body.service
}

/** Flips the Active/Inactive availability flag. */
export const toggleservice = async (
  id: string,
  isActive: boolean
): Promise<ServiceListItem> => {
  const body = await request<ServiceDetailApiResponse>(`/api/services/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  })
  return body.service
}

/** Permanently removes a service. */
export const deleteservice = async (id: string): Promise<string> => {
  const body = await request<ServiceApiResponse>(`/api/services/${id}`, {
    method: "DELETE",
  })
  return body.message
}
