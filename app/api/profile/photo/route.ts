import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@/app/types/images"
import { deleteStoredImage, storeImage } from "@/lib/image-storage"
import {
  getUserImage,
  profileError,
  requireProfileApi,
  updateUserProfile,
} from "@/lib/profile"

/**
 * POST /api/profile/photo — stores the caller's avatar and points their user
 * document at the path that serves it.
 */
export async function POST(request: Request): Promise<Response> {
  // 1. Authentication — any signed-in role may update its own photo.
  const auth = await requireProfileApi()
  if (auth instanceof Response) return auth

  // 2. Content type — file uploads only.
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return profileError(415, "Content-Type must be multipart/form-data.")
  }

  // 3. Read the file — a malformed body must not escape as a 500.
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return profileError(400, "The uploaded photo could not be read.")
  }

  const file = form.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return profileError(400, "Choose a photo to upload.")
  }

  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return profileError(415, "Only PNG, JPG, or WebP images are supported.")
  }

  if (file.size > IMAGE_MAX_BYTES) {
    return profileError(413, "Profile photos must be 5MB or less.")
  }

  const previous = await getUserImage(auth.userId)

  // 4. Store the new photo.
  let url: string
  try {
    url = await storeImage(file)
  } catch (err) {
    console.error("[api/profile/photo] could not store the photo:", err)
    return profileError(
      502,
      "The photo could not be uploaded. Please try again."
    )
  }

  // 5. Point the account at the new photo.
  const saved = await updateUserProfile(auth.userId, { image: url })
  if (!saved) {
    // Nothing references the row we just wrote — drop it rather than leak it.
    await deleteStoredImage(url)
    return profileError(404, "Your account could no longer be found.")
  }

  // 6. Remove the photo this one replaced.
  if (previous && previous !== url) {
    await deleteStoredImage(previous)
  }

  return Response.json({ success: true, url })
}
