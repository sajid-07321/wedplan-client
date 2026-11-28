import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@/app/types/images"
import { storeImage } from "@/lib/image-storage"
import { getSession } from "@/lib/session"

/**
 * POST /api/uploads — stores one image for the signed-in user and returns
 * the path that serves it. Used by the Add Service form (and available to
 * any signed-in role).
 */

export const runtime = "nodejs"

function uploadError(status: number, message: string): Response {
  return Response.json({ success: false, message }, { status })
}

export async function POST(request: Request): Promise<Response> {
  // 1. Authentication — any signed-in role may upload.
  const session = await getSession()
  if (!session) {
    return uploadError(401, "You must be signed in to upload an image.")
  }

  // 2. Content type — file uploads only.
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return uploadError(415, "Content-Type must be multipart/form-data.")
  }

  // 3. Read the file — a malformed body must not escape as a 500.
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return uploadError(400, "The uploaded image could not be read.")
  }

  const file = form.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return uploadError(400, "Choose an image to upload.")
  }

  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return uploadError(415, "Only PNG, JPG, or WebP images are supported.")
  }

  if (file.size > IMAGE_MAX_BYTES) {
    return uploadError(413, "Images must be 5MB or less.")
  }

  // 4. Store — the bytes stay in our own database, so no API key or
  //    third-party host is involved.
  try {
    const url = await storeImage(file)
    return Response.json({ success: true, url })
  } catch (err) {
    console.error("[api/uploads] could not store the image:", err)
    return uploadError(
      502,
      "The image could not be uploaded. Please try again."
    )
  }
}
