import { mongoDb } from "@/lib/auth"

/**
 * Server-side data for the home "Featured Wedding Services" grid.
 *
 * The showcase reads the `services` collection directly instead of calling
 * Express: the backend's list endpoint is scoped to the signed-in vendor
 * (`x-vendor-id`), so there is no public API for home-page content. Only the
 * seeded showcase documents carry `featuredPartner: true`, which keeps
 * vendor-submitted listings out of the grid without needing a second
 * collection.
 *
 * Server-only: uses the shared Mongo client from `lib/auth`.
 */

/** A showcase listing, whitelisted down to the fields the card renders. */
export type FeaturedService = {
  id: string
  title: string
  category: string
  price: number
  location: string
  description: string
  vendorName: string
  vendorType: string
  featuredPartner: boolean
  imageUrl: string
}

/** Two rows of three cards, matching the rest of the home grids. */
const FEATURED_LIMIT = 6

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key]
  return typeof value === "string" ? value.trim() : ""
}

function readPrice(record: Record<string, unknown>): number {
  // Showcase documents use `startingPrice`; anything else falls back to the
  // vendor-facing `price` field so a relabelled document still renders.
  for (const key of ["startingPrice", "price"]) {
    const value = record[key]
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      return value
    }
  }
  return 0
}

function toFeaturedService(raw: unknown): FeaturedService | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null

  const record = raw as Record<string, unknown>

  const id = record._id instanceof Object ? String(record._id) : ""
  const title = readString(record, "serviceName")
  const imageUrl = readString(record, "imageUrl")

  if (!id || !title || !imageUrl) return null

  return {
    id,
    title,
    category: readString(record, "category"),
    price: readPrice(record),
    location: readString(record, "location"),
    description: readString(record, "description"),
    vendorName: readString(record, "vendorName"),
    vendorType: readString(record, "vendorType"),
    featuredPartner: record.featuredPartner === true,
    imageUrl,
  }
}

/**
 * The featured showcase listings in seed order. A failed read logs and yields
 * an empty array so the home page can render without its grid rather than
 * throw on every request.
 */
export async function getFeaturedServices(): Promise<FeaturedService[]> {
  try {
    const docs = await mongoDb
      .collection("services")
      .find({
        featuredPartner: true,
        imageUrl: { $type: "string" },
        isActive: { $ne: false },
        status: { $nin: ["pending", "rejected"] },
      })
      .sort({ _id: 1 })
      .limit(FEATURED_LIMIT)
      .toArray()

    return docs
      .map(toFeaturedService)
      .filter((service): service is FeaturedService => service !== null)
  } catch (err) {
    console.error(
      "[home] could not load featured services:",
      err instanceof Error ? err.message : err
    )
    return []
  }
}
