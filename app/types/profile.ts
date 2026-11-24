/**
 * Profile settings types — shared by the profile screens, their client form,
 * and the `/api/profile` route handlers.
 */

/** Maximums enforced by the API routes (and mirrored by the form inputs). */
export const PROFILE_LIMITS = {
  name: 100,
  email: 254,
  /** imgBB rejects anything larger than this. */
  photoBytes: 5 * 1024 * 1024,
} as const

/** Accepted photo types — must match the file input's `accept` attribute. */
export const PROFILE_PHOTO_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const

/** What the browser renders and may send to POST /api/profile. */
export type ProfileFormValues = {
  name: string
  email: string
}

/** POST /api/profile */
export type ProfileApiResponse =
  { success: true; message: string } | { success: false; message: string }

/** POST /api/profile/photo */
export type ProfilePhotoApiResponse =
  { success: true; url: string } | { success: false; message: string }
