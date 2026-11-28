import "server-only"

import { ObjectId, type Document } from "mongodb"
import type {
  AdminOverviewStats,
  AdminPageResult,
  AdminServiceItem,
  AdminServicePageResult,
  AdminTransactionItem,
  AdminUserItem,
} from "@/app/types/admin"
import type { PaymentStatus } from "@/app/types/subscription"
import { SERVICE_CATEGORIES, type ServiceStatus } from "@/app/types/services"
import { mongoDb } from "@/lib/auth"
import { normalizeRole, type Role } from "@/lib/roles"

const PAGE_SIZE = 10
const VERIFIED_STRIPE_SESSION = /^cs_(test|live)_/

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function pageNumber(value: number | undefined): number {
  return Number.isInteger(value) && value && value > 0
    ? Math.min(value, 100_000)
    : 1
}

function pageResult<T>(
  items: T[],
  page: number,
  total: number
): AdminPageResult<T> {
  return {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  }
}

function toId(value: unknown): string {
  if (value instanceof ObjectId) return value.toHexString()
  return typeof value === "string" ? value : ""
}

function readDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  if (typeof value === "string") {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date
  }
  return null
}

function toIsoDate(value: unknown): string {
  return readDate(value)?.toISOString() ?? ""
}

function isUserBlocked(record: Document): boolean {
  if (record.banned !== true) return false
  const expires = readDate(record.banExpires)
  return !expires || expires.getTime() > Date.now()
}

function toAdminUser(raw: Document): AdminUserItem | null {
  const id = toId(raw._id)
  if (!id) return null

  const role = normalizeRole(raw.accountType ?? raw.role)

  return {
    id,
    name: typeof raw.name === "string" ? raw.name : "",
    email: typeof raw.email === "string" ? raw.email : "",
    role,
    businessName: typeof raw.businessName === "string" ? raw.businessName : "",
    plan: raw.subscriptionPlan === "premium" ? "Premium" : "Free",
    status: isUserBlocked(raw) ? "Blocked" : "Active",
    createdAt: toIsoDate(raw.createdAt),
    emailVerified: raw.emailVerified === true,
  }
}

function appRoleFilter(role: Role): Document {
  const legacyRoles =
    role === "customer"
      ? [{ role: "customer" }, { role: "user" }, { role: { $exists: false } }]
      : [{ role }]

  return {
    $or: [
      { accountType: role },
      {
        $and: [{ accountType: { $exists: false } }, { $or: legacyRoles }],
      },
    ],
  }
}

function buildUserFilter({
  search,
  role,
  status,
}: {
  search?: string
  role?: string
  status?: string
}): Document {
  const clauses: Document[] = []

  if (role === "customer" || role === "vendor" || role === "admin") {
    clauses.push(appRoleFilter(role))
  }

  if (status === "blocked") {
    clauses.push({
      banned: true,
      $or: [
        { banExpires: null },
        { banExpires: { $exists: false } },
        { banExpires: { $gt: new Date() } },
      ],
    })
  } else if (status === "active") {
    clauses.push({
      $or: [{ banned: { $ne: true } }, { banExpires: { $lte: new Date() } }],
    })
  }

  const query = search?.trim().slice(0, 100)
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i")
    clauses.push({
      $or: [{ name: pattern }, { email: pattern }, { businessName: pattern }],
    })
  }

  return clauses.length ? { $and: clauses } : {}
}

export async function getAdminOverview(): Promise<AdminOverviewStats> {
  const payments = mongoDb.collection("payments")
  const verifiedPayments = { stripeSessionId: VERIFIED_STRIPE_SESSION }
  const [
    totalUsers,
    vendors,
    customers,
    totalServices,
    pendingServices,
    totalTransactions,
    completedPayments,
  ] = await Promise.all([
    mongoDb.collection("user").countDocuments({}),
    mongoDb.collection("user").countDocuments(appRoleFilter("vendor")),
    mongoDb.collection("user").countDocuments(appRoleFilter("customer")),
    mongoDb.collection("services").countDocuments({}),
    mongoDb.collection("services").countDocuments({ status: "pending" }),
    payments.countDocuments(verifiedPayments),
    payments
      .find({ ...verifiedPayments, status: "Completed" })
      .project({ amount: 1 })
      .toArray(),
  ])

  return {
    totalUsers,
    vendors,
    customers,
    totalServices,
    pendingServices,
    totalTransactions,
    verifiedRevenue: completedPayments.reduce(
      (total, payment) =>
        total +
        (typeof payment.amount === "number" && Number.isFinite(payment.amount)
          ? payment.amount
          : 0),
      0
    ),
  }
}

export async function listAdminUsers({
  search,
  role,
  status,
  page: requestedPage,
}: {
  search?: string
  role?: string
  status?: string
  page?: number
} = {}): Promise<AdminPageResult<AdminUserItem>> {
  const page = pageNumber(requestedPage)
  const collection = mongoDb.collection("user")
  const filter = buildUserFilter({ search, role, status })
  const [total, records] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter)
      .project({
        name: 1,
        email: 1,
        role: 1,
        accountType: 1,
        businessName: 1,
        subscriptionPlan: 1,
        banned: 1,
        banExpires: 1,
        createdAt: 1,
        emailVerified: 1,
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
  ])
  const items = records
    .map(toAdminUser)
    .filter((user): user is AdminUserItem => user !== null)

  return pageResult(items, page, total)
}

function readServiceStatus(value: unknown, hasVendor: boolean): ServiceStatus {
  if (value === "approved" || value === "rejected" || value === "pending") {
    return value
  }
  return hasVendor ? "pending" : "approved"
}

function readServicePrice(record: Document): number | null {
  for (const key of ["startingPrice", "price"]) {
    const value = record[key]
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      return value
    }
  }
  return null
}

export async function listAdminServices({
  search,
  status,
  category,
  page: requestedPage,
}: {
  search?: string
  status?: string
  category?: string
  page?: number
} = {}): Promise<AdminServicePageResult> {
  const page = pageNumber(requestedPage)
  const clauses: Document[] = []
  if (status === "pending" || status === "rejected") {
    clauses.push({ status })
  } else if (status === "approved") {
    clauses.push({ status: { $nin: ["pending", "rejected"] } })
  }
  if (category && category !== "all") clauses.push({ category })

  const query = search?.trim().slice(0, 100)
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i")
    clauses.push({
      $or: [
        { serviceName: pattern },
        { location: pattern },
        { vendorName: pattern },
      ],
    })
  }

  const filter = clauses.length ? { $and: clauses } : {}
  const collection = mongoDb.collection("services")
  const [total, records, categories] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
    collection.distinct("category"),
  ])

  const vendorIds = [
    ...new Set(
      records
        .map((record) =>
          typeof record.vendorId === "string" ? record.vendorId : ""
        )
        .filter(Boolean)
    ),
  ]
  const vendorIdFilters: Document[] = []
  for (const id of vendorIds) {
    vendorIdFilters.push({ _id: id })
    if (ObjectId.isValid(id)) vendorIdFilters.push({ _id: new ObjectId(id) })
  }

  const vendors =
    vendorIdFilters.length > 0
      ? await mongoDb
          .collection("user")
          .find({ $or: vendorIdFilters })
          .project({ name: 1, email: 1, businessName: 1 })
          .toArray()
      : []
  const vendorById = new Map(
    vendors.map((vendor) => [
      toId(vendor._id),
      {
        name:
          (typeof vendor.businessName === "string" && vendor.businessName) ||
          (typeof vendor.name === "string" && vendor.name) ||
          "WedPlan Vendor",
        email: typeof vendor.email === "string" ? vendor.email : "",
      },
    ])
  )

  const items = records.flatMap((record) => {
    const id = toId(record._id)
    const serviceName =
      typeof record.serviceName === "string" ? record.serviceName.trim() : ""
    const price = readServicePrice(record)
    if (!id || !serviceName || price === null) return []

    const vendorId = typeof record.vendorId === "string" ? record.vendorId : ""
    const vendor = vendorById.get(vendorId)
    const vendorName =
      (typeof record.vendorName === "string" && record.vendorName) ||
      vendor?.name ||
      "WedPlan Vendor"
    const recordStatus = readServiceStatus(record.status, Boolean(vendorId))

    return [
      {
        id,
        serviceName,
        category:
          typeof record.category === "string" ? record.category : "Other",
        price,
        location: typeof record.location === "string" ? record.location : "",
        description:
          typeof record.description === "string" ? record.description : "",
        vendorName,
        vendorEmail: vendor?.email ?? "",
        status: recordStatus,
        isActive: record.isActive !== false && recordStatus !== "rejected",
        imageUrl: typeof record.imageUrl === "string" ? record.imageUrl : "",
        createdAt: toIsoDate(record.createdAt),
      } satisfies AdminServiceItem,
    ]
  })

  return {
    ...pageResult(items, page, total),
    categories: [
      ...new Set([
        ...SERVICE_CATEGORIES,
        ...categories.filter(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0
        ),
      ]),
    ].sort((a, b) => a.localeCompare(b)),
  }
}

function readPaymentStatus(value: unknown): PaymentStatus | null {
  return value === "Completed" || value === "Pending" || value === "Cancelled"
    ? value
    : null
}

export async function listAdminTransactions({
  search,
  status,
  page: requestedPage,
}: {
  search?: string
  status?: string
  page?: number
} = {}): Promise<AdminPageResult<AdminTransactionItem>> {
  const page = pageNumber(requestedPage)
  const paymentFilter: Document = {
    stripeSessionId: VERIFIED_STRIPE_SESSION,
  }
  if (
    status === "Completed" ||
    status === "Pending" ||
    status === "Cancelled"
  ) {
    paymentFilter.status = status
  }

  const query = search?.trim().slice(0, 100)
  let vendorIds: string[] | null = null
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "i")
    const matches = await mongoDb
      .collection("user")
      .find({
        $or: [{ name: pattern }, { businessName: pattern }, { email: pattern }],
      })
      .project({ _id: 1 })
      .limit(1000)
      .toArray()
    vendorIds = matches.map((user) => toId(user._id)).filter(Boolean)
    const paymentUserIds: (string | ObjectId)[] = []
    for (const id of vendorIds) {
      paymentUserIds.push(id)
      if (ObjectId.isValid(id)) paymentUserIds.push(new ObjectId(id))
    }
    paymentFilter.userId =
      paymentUserIds.length > 0 ? { $in: paymentUserIds } : "__no_match__"
  }

  const collection = mongoDb.collection("payments")
  const [total, records] = await Promise.all([
    collection.countDocuments(paymentFilter),
    collection
      .find(paymentFilter)
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
  ])
  const userIds = [
    ...new Set(
      records.map((record) => String(record.userId ?? "")).filter(Boolean)
    ),
  ]
  const userIdFilters: Document[] = []
  for (const id of userIds) {
    userIdFilters.push({ _id: id })
    if (ObjectId.isValid(id)) userIdFilters.push({ _id: new ObjectId(id) })
  }
  const users =
    userIdFilters.length > 0
      ? await mongoDb
          .collection("user")
          .find({ $or: userIdFilters })
          .project({ name: 1, email: 1, businessName: 1 })
          .toArray()
      : []
  const userById = new Map(
    users.map((user) => [
      toId(user._id),
      {
        name:
          (typeof user.businessName === "string" && user.businessName) ||
          (typeof user.name === "string" && user.name) ||
          "WedPlan Vendor",
        email: typeof user.email === "string" ? user.email : "",
      },
    ])
  )

  const items = records.flatMap((record) => {
    const id = toId(record._id)
    const amount =
      typeof record.amount === "number" && Number.isFinite(record.amount)
        ? record.amount
        : null
    const date = readDate(record.date ?? record.createdAt)
    const paymentStatus = readPaymentStatus(record.status)
    const userId = String(record.userId ?? "")
    if (
      !id ||
      amount === null ||
      !date ||
      !paymentStatus ||
      !VERIFIED_STRIPE_SESSION.test(String(record.stripeSessionId ?? ""))
    ) {
      return []
    }

    const user = userById.get(userId)
    return [
      {
        id,
        vendorName: user?.name ?? "WedPlan Vendor",
        vendorEmail: user?.email ?? "",
        plan: typeof record.plan === "string" ? record.plan : "Premium",
        amount,
        status: paymentStatus,
        date: date.toISOString(),
      },
    ]
  })

  return pageResult(items, page, total)
}
