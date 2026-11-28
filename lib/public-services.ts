import { ObjectId } from "mongodb"
import { mongoDb } from "@/lib/auth"
import { SERVICE_FALLBACK_IMAGE } from "@/lib/service-images"

/**
 * Public read side of the `services` collection: the browse grid and the
 * service detail page.
 *
 * Two generations of documents live side by side in that collection:
 * the seeded showcase listings (string `_id`, `startingPrice`, `vendorName`,
 * `imageUrl`) and vendor-submitted packages (ObjectId `_id`, `price`,
 * `vendorId`, no image). Both are normalised into one `PublicService` shape
 * so the cards and the detail screen never care which they got.
 *
 * Reads go straight to Mongo instead of Express: the backend's list endpoint
 * is scoped to the signed-in vendor (`x-vendor-id`), so there is no public
 * API for marketplace content.
 *
 * Server-only: uses the shared Mongo client from `lib/auth`.
 */

/** A marketplace listing, whitelisted down to the fields the pages render. */
export type PublicService = {
  id: string
  title: string
  category: string
  price: number
  location: string
  description: string
  /** Owner account id; empty on seeded showcase listings. */
  vendorId: string
  vendorName: string
  vendorType: string
  featuredPartner: boolean
  imageUrl: string
  /** ISO timestamp; documents without one sort as the oldest. */
  createdAt: string
}

/** Seed ids and vendor ids are both 24 hex characters. */
const ID_PATTERN = /^[0-9a-f]{24}$/i

/** Keeps one runaway collection from shipping a multi-megabyte page. */
const SERVICE_LIMIT = 500

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key]
  return typeof value === "string" ? value.trim() : ""
}

function readPrice(record: Record<string, unknown>): number | null {
  // Showcase documents use `startingPrice`; vendor packages use `price`.
  for (const key of ["startingPrice", "price"]) {
    const value = record[key]
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      return value
    }
  }
  return null
}

function readId(record: Record<string, unknown>): string {
  const value = record._id
  if (value instanceof ObjectId) return value.toHexString()
  return typeof value === "string" ? value.trim() : ""
}

function readCreatedAt(record: Record<string, unknown>): string {
  const value = record.createdAt
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString()
  }
  return typeof value === "string" ? value : ""
}

/**
 * Pending/rejected vendor submissions and paused listings are hidden.
 * Seeded showcase listings have no status and remain browsable.
 */
function isBrowsable(record: Record<string, unknown>): boolean {
  return (
    record.isActive !== false &&
    record.status !== "pending" &&
    record.status !== "rejected"
  )
}

function toPublicService(raw: unknown): PublicService | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null

  const record = raw as Record<string, unknown>
  const id = readId(record)
  const title = readString(record, "serviceName")
  const location = readString(record, "location")
  const price = readPrice(record)

  if (!id || !title || !location || price === null) return null

  return {
    id,
    title,
    category: readString(record, "category") || "Other",
    price,
    location,
    description: readString(record, "description"),
    vendorId: readString(record, "vendorId"),
    vendorName: readString(record, "vendorName"),
    vendorType: readString(record, "vendorType") || "Verified Vendor",
    featuredPartner: record.featuredPartner === true,
    imageUrl: readString(record, "imageUrl") || SERVICE_FALLBACK_IMAGE,
    createdAt: readCreatedAt(record),
  }
}

/**
 * Vendor-submitted listings store only a `vendorId`; resolve the display
 * name from the account that owns them. One batched query covers the whole
 * page, and a missing account simply leaves the fallback in place.
 */
async function resolveVendorNames(
  services: PublicService[],
  vendorIdsByService: Map<string, string>
): Promise<void> {
  const missing = services.filter((service) => !service.vendorName)
  if (missing.length === 0) return

  const ids = [
    ...new Set(
      missing
        .map((service) => vendorIdsByService.get(service.id))
        .filter((value): value is string => Boolean(value))
    ),
  ]
  if (ids.length === 0) return

  // better-auth writes ObjectId ids; accept string ids too so an account
  // created by either shape still resolves.
  const clauses: object[] = []
  for (const id of ids) {
    clauses.push({ _id: id })
    if (ID_PATTERN.test(id)) clauses.push({ _id: new ObjectId(id) })
  }

  try {
    const users = await mongoDb
      .collection("user")
      .find({ $or: clauses })
      .project({ name: 1, businessName: 1 })
      .toArray()

    const nameById = new Map<string, string>()
    for (const user of users) {
      const record = user as Record<string, unknown>
      const name =
        typeof record.businessName === "string" && record.businessName.trim()
          ? record.businessName.trim()
          : typeof record.name === "string"
            ? record.name.trim()
            : ""
      if (name) nameById.set(String(record._id), name)
    }

    for (const service of missing) {
      const vendorId = vendorIdsByService.get(service.id)
      if (!vendorId) continue
      const name = nameById.get(vendorId)
      if (name) service.vendorName = name
    }
  } catch (err) {
    // A failed lookup only costs the vendor label — the listing still shows.
    console.error(
      "[services] could not resolve vendor names:",
      err instanceof Error ? err.message : err
    )
  }
}

/** Every browsable listing, featured first, then most recently added. */
export async function getPublicServices(): Promise<PublicService[]> {
  try {
    const docs = await mongoDb
      .collection("services")
      .find({})
      .limit(SERVICE_LIMIT)
      .toArray()

    const vendorIds = new Map<string, string>()
    const services: PublicService[] = []

    for (const doc of docs) {
      const record = doc as Record<string, unknown>
      if (!isBrowsable(record)) continue

      const service = toPublicService(doc)
      if (!service) continue

      const vendorId =
        typeof record.vendorId === "string" ? record.vendorId.trim() : ""
      if (vendorId && !service.vendorName) vendorIds.set(service.id, vendorId)

      services.push(service)
    }

    await resolveVendorNames(services, vendorIds)

    return services.sort((a, b) => {
      if (a.featuredPartner !== b.featuredPartner) {
        return a.featuredPartner ? -1 : 1
      }
      return b.createdAt.localeCompare(a.createdAt)
    })
  } catch (err) {
    console.error(
      "[services] could not load services:",
      err instanceof Error ? err.message : err
    )
    return []
  }
}

/** One browsable listing by id, or null when it is missing or hidden. */
export async function getPublicService(
  id: string
): Promise<PublicService | null> {
  if (!ID_PATTERN.test(id)) return null

  // Seed ids are strings, vendor ids are ObjectIds — try both shapes.
  const clauses: object[] = [{ _id: id }, { _id: new ObjectId(id) }]

  try {
    const doc = await mongoDb.collection("services").findOne({ $or: clauses })
    if (!doc) return null

    const record = doc as Record<string, unknown>
    if (!isBrowsable(record)) return null

    const service = toPublicService(doc)
    if (!service) return null

    const vendorId =
      typeof record.vendorId === "string" ? record.vendorId.trim() : ""
    if (vendorId && !service.vendorName) {
      await resolveVendorNames([service], new Map([[service.id, vendorId]]))
    }

    return service
  } catch (err) {
    console.error(
      "[services] could not load service:",
      err instanceof Error ? err.message : err
    )
    return null
  }
}
