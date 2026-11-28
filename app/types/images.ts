/**
 * Image uploads shared by profile photos and service listing photos.
 *
 * Files are stored server-side and served from `/api/images/<id>`; a plain
 * https URL (the seeded showcase listings) may also be stored on a document.
 */

/** Cap enforced by the upload routes and mirrored by the file inputs. */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024

/** Accepted image types — must match the file inputs' `accept` attribute. */
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const

/** Paths produced by the legacy Mongo-backed upload route. */
export const STORED_IMAGE_PATTERN = /^\/api\/images\/[0-9a-f]{24}$/i

const REMOTE_IMAGE_PATTERN = /^https:\/\/[^\s"'<>]+$/i

/**
 * Only a path we produced, or a plain https image (the seeded showcase
 * listings), may be stored on a document. Anything else — `javascript:`,
 * `data:`, protocol-relative paths — is rejected.
 */
export function isSafeImageUrl(value: string): boolean {
  return STORED_IMAGE_PATTERN.test(value) || REMOTE_IMAGE_PATTERN.test(value)
}

/** POST /api/uploads */
export type ImageUploadApiResponse =
  { success: true; url: string } | { success: false; message: string }
