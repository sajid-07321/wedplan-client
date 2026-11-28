import "server-only"

import { Binary, ObjectId } from "mongodb"
import { STORED_IMAGE_PATTERN } from "@/app/types/images"
import { mongoDb } from "@/lib/auth"

/**
 * Binary image storage for avatars and service listing photos.
 *
 * Files are stored in the `uploads` collection and served from
 * `/api/images/<id>` — no third-party image host and no API key. Replacing a
 * photo removes the row it replaced.
 *
 * Server-only: uses the shared Mongo client.
 */

const COLLECTION = "uploads"

export type StoredImage = {
  data: Uint8Array
  contentType: string
}

/**
 * Persists one image and returns the public path that serves it
 * (`/api/images/<id>`). The caller has already checked the type and size.
 */
export async function storeImage(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())

  const result = await mongoDb.collection(COLLECTION).insertOne({
    data: new Binary(bytes),
    contentType: file.type,
    createdAt: new Date(),
  })

  return `/api/images/${result.insertedId.toString()}`
}

/** Reads one image, or null when the id is malformed or the row is gone. */
export async function readImage(id: string): Promise<StoredImage | null> {
  if (!ObjectId.isValid(id)) return null

  const doc = await mongoDb
    .collection(COLLECTION)
    .findOne({ _id: new ObjectId(id) })
  if (!doc) return null

  const stored = doc.data
  const bytes =
    stored instanceof Binary
      ? stored.buffer
      : stored instanceof Uint8Array
        ? stored
        : null

  if (!bytes || typeof doc.contentType !== "string") return null

  // Copy out of the driver's view so the Response never aliases driver memory.
  return { data: new Uint8Array(bytes), contentType: doc.contentType }
}

/** Best-effort removal of an image we stored (e.g. when a photo is replaced). */
export async function deleteStoredImage(url: string): Promise<void> {
  if (!STORED_IMAGE_PATTERN.test(url)) return

  const id = url.slice("/api/images/".length)
  if (!ObjectId.isValid(id)) return

  try {
    await mongoDb.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) })
  } catch (err) {
    // An orphaned row costs storage, not correctness — never fail the request.
    console.error(
      "[images] could not delete an unused image:",
      err instanceof Error ? err.message : err
    )
  }
}
