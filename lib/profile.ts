import { ObjectId } from "mongodb"
import { mongoDb } from "@/lib/auth"
import { getSession } from "@/lib/session"
import { PROFILE_LIMITS, type ProfileFormValues } from "@/app/types/profile"

/**
 * Server-side plumbing for the `/api/profile` routes: session gatekeeping,
 * payload validation, and the write to the `user` document better-auth owns.
 *
 * better-auth's own `/update-user` endpoint rejects `email`, and its
 * change-email flow needs an email provider this app doesn't configure, so
 * the profile fields are written to the shared Mongo document directly — one
 * atomic `$set` for name, email, and image. better-auth reads that document
 * on every session lookup, so a change is visible on the next request.
 *
 * Server-only: uses getSession() (next/headers) and the shared Mongo client.
 */

export function profileError(status: number, message: string): Response {
  return Response.json({ success: false, message }, { status })
}

/** 401 when there is no session; otherwise the verified user id. */
export async function requireProfileApi(): Promise<
  { userId: string } | Response
> {
  const session = await getSession()

  if (!session) {
    return profileError(401, "You must be signed in to update your profile.")
  }

  return { userId: session.user.id }
}

export type ProfileValidation =
  | { ok: true; data: Partial<ProfileFormValues> }
  | { ok: false; message: string }

/**
 * Whitelists a raw request body into the fields we are willing to write.
 * Anything extra (role, businessName, emailVerified, …) is dropped rather
 * than trusted, and each value is normalised the way it will be stored.
 */
export function validateProfilePayload(body: unknown): ProfileValidation {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, message: "Request body must be a JSON object." }
  }

  const raw = body as Record<string, unknown>
  const data: Partial<ProfileFormValues> = {}

  if (raw.name !== undefined) {
    if (typeof raw.name !== "string") {
      return { ok: false, message: "Full name must be text." }
    }

    const name = raw.name.trim()
    if (!name) {
      return { ok: false, message: "Full name is required." }
    }
    if (name.length > PROFILE_LIMITS.name) {
      return {
        ok: false,
        message: `Full name must be ${PROFILE_LIMITS.name} characters or fewer.`,
      }
    }

    data.name = name
  }

  if (raw.email !== undefined) {
    if (typeof raw.email !== "string") {
      return { ok: false, message: "Email address must be text." }
    }

    // Stored lowercase so the uniqueness check below is case-insensitive.
    const email = raw.email.trim().toLowerCase()
    if (
      email.length > PROFILE_LIMITS.email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return { ok: false, message: "Enter a valid email address." }
    }

    data.email = email
  }

  if (data.name === undefined && data.email === undefined) {
    return { ok: false, message: "Nothing to update." }
  }

  return { ok: true, data }
}

/**
 * `user._id` is an ObjectId — the adapter generates 24-char hex ids. A value
 * that can never be one is reported as "no such account" instead of being
 * handed to Mongo as a string that could never match.
 */
function toMongoId(userId: string): ObjectId | null {
  return ObjectId.isValid(userId) ? new ObjectId(userId) : null
}

/** The photo URL currently stored on the account ("" when there is none). */
export async function getUserImage(userId: string): Promise<string> {
  const _id = toMongoId(userId)
  if (!_id) return ""

  const doc = await mongoDb
    .collection("user")
    .findOne({ _id }, { projection: { image: 1 } })

  return typeof doc?.image === "string" ? doc.image : ""
}

/** True when an account other than the caller's already uses this address. */
export async function isEmailTaken(
  userId: string,
  email: string
): Promise<boolean> {
  const _id = toMongoId(userId)
  if (!_id) return false

  const existing = await mongoDb.collection("user").findOne({
    _id: { $ne: _id },
    email,
  })

  return existing !== null
}

/**
 * Applies the given fields to the caller's user document. Resolves `false`
 * when the account no longer exists, so the route can answer 404 instead of
 * reporting a success that changed nothing.
 */
export async function updateUserProfile(
  userId: string,
  fields: Partial<ProfileFormValues> & { image?: string }
): Promise<boolean> {
  const $set: Record<string, unknown> = { updatedAt: new Date() }

  if (fields.name !== undefined) $set.name = fields.name
  if (fields.email !== undefined) $set.email = fields.email
  if (fields.image !== undefined) $set.image = fields.image

  const _id = toMongoId(userId)
  if (!_id) return false

  const result = await mongoDb.collection("user").updateOne({ _id }, { $set })

  return result.matchedCount > 0
}
