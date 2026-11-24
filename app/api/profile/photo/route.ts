import { PROFILE_LIMITS, PROFILE_PHOTO_TYPES } from "@/app/types/profile"
import {
  profileError,
  requireProfileApi,
  updateUserProfile,
} from "@/lib/profile"

// Long enough for a 5MB upload, short enough to keep the user from staring
// at a spinner forever when imgBB is having a bad day.
const UPLOAD_TIMEOUT_MS = 20_000

/**
 * POST /api/profile/photo — stores the caller's avatar on imgBB and points
 * their user document at the returned URL.
 *
 * The imgBB key never leaves the server: the browser sends us the file and
 * gets back the finished URL.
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

  if (!(PROFILE_PHOTO_TYPES as readonly string[]).includes(file.type)) {
    return profileError(415, "Only PNG, JPG, or WebP images are supported.")
  }

  if (file.size > PROFILE_LIMITS.photoBytes) {
    return profileError(413, "Profile photos must be 5MB or less.")
  }

  const apiKey = process.env.IMGBB_API_KEY
  if (!apiKey) {
    // Configuration problem — log it, but never tell the client which
    // variable is missing.
    console.error("[api/profile/photo] IMGBB_API_KEY is not configured.")
    return profileError(
      503,
      "Photo uploads are temporarily unavailable. Please try again later."
    )
  }

  // imgBB takes the image as base64.
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64")
  const payload = new FormData()
  payload.set("image", base64)

  let upstream: Response
  try {
    upstream = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        body: payload,
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
        cache: "no-store",
      }
    )
  } catch (err) {
    const timedOut =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")

    if (timedOut) {
      return profileError(504, "The upload timed out. Please try again.")
    }

    console.error(
      "[api/profile/photo] imgBB unreachable:",
      err instanceof Error ? err.message : err
    )
    return profileError(
      502,
      "We could not reach the photo service. Please try again later."
    )
  }

  if (!upstream.ok) {
    console.error(`[api/profile/photo] imgBB responded ${upstream.status}.`)
    return profileError(
      502,
      "The photo could not be uploaded. Please try again."
    )
  }

  // 4. Read the hosted URL — a malformed body degrades to a generic failure
  //    rather than leaking the raw upstream response.
  let url: string | null = null
  try {
    const body = (await upstream.json()) as {
      data?: { display_url?: unknown; url?: unknown }
    }
    const candidate = body.data?.display_url ?? body.data?.url

    if (typeof candidate === "string" && candidate.startsWith("https://")) {
      url = candidate
    }
  } catch {
    // Fall through to the generic failure below.
  }

  if (!url) {
    return profileError(
      502,
      "The photo could not be uploaded. Please try again."
    )
  }

  // 5. Point the account at the new photo.
  const saved = await updateUserProfile(auth.userId, { image: url })
  if (!saved) {
    return profileError(404, "Your account could no longer be found.")
  }

  return Response.json({ success: true, url })
}
