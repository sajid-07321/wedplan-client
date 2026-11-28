import { readImage } from "@/lib/image-storage"

/**
 * GET /api/images/[id] — serves legacy images stored in Mongo.
 *
 * Ids are unique per upload and their bytes never change, so responses are
 * cacheable forever. Unknown or malformed ids are a plain 404.
 */

export const runtime = "nodejs"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params

  let image: Awaited<ReturnType<typeof readImage>> = null
  try {
    image = await readImage(id)
  } catch (err) {
    console.error(
      "[api/images] lookup failed:",
      err instanceof Error ? err.message : err
    )
  }

  if (!image) {
    return new Response("Not found", { status: 404 })
  }

  return new Response(Buffer.from(image.data), {
    headers: {
      "Content-Type": image.contentType,
      "Content-Length": String(image.data.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
