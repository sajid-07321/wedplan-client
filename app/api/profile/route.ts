import {
  isEmailTaken,
  profileError,
  requireProfileApi,
  updateUserProfile,
  validateProfilePayload,
} from "@/lib/profile"

/**
 * POST /api/profile — updates the caller's own name and email.
 *
 * Identity always comes from the session, never from the client, and only
 * the whitelisted fields are ever written.
 */
export async function POST(request: Request): Promise<Response> {
  // 1. Authentication — any signed-in role may edit its own profile.
  const auth = await requireProfileApi()
  if (auth instanceof Response) return auth

  // 2. Content type — JSON only.
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return profileError(415, "Content-Type must be application/json.")
  }

  // 3. Parse — malformed JSON must not escape as a 500.
  let parsed: unknown
  try {
    parsed = await request.json()
  } catch {
    return profileError(400, "Request body contains invalid JSON.")
  }

  // 4. Validation — rebuilt from scratch so unknown fields are dropped.
  const result = validateProfilePayload(parsed)
  if (!result.ok) {
    return profileError(400, result.message)
  }

  // 5. Email addresses are unique across accounts (self is excluded, so
  //    resaving an unchanged address never trips this).
  if (
    result.data.email &&
    (await isEmailTaken(auth.userId, result.data.email))
  ) {
    return profileError(409, "That email address is already in use.")
  }

  // 6. Write.
  const updated = await updateUserProfile(auth.userId, result.data)
  if (!updated) {
    return profileError(404, "Your account could no longer be found.")
  }

  return Response.json({ success: true, message: "Profile updated." })
}
