import type { PaymentStatus } from "@/app/types/subscription"
import type { ServiceStatus } from "@/app/types/services"

export type AdminOverviewStats = {
  totalUsers: number
  vendors: number
  customers: number
  totalServices: number
  pendingServices: number
  totalTransactions: number
  verifiedRevenue: number
}

export type AdminUserItem = {
  id: string
  name: string
  email: string
  role: "customer" | "vendor" | "admin"
  businessName: string
  plan: "Free" | "Premium"
  status: "Active" | "Blocked"
  createdAt: string
  emailVerified: boolean
}

export type AdminServiceItem = {
  id: string
  serviceName: string
  category: string
  price: number
  location: string
  description: string
  vendorName: string
  vendorEmail: string
  status: ServiceStatus
  isActive: boolean
  imageUrl: string
  createdAt: string
}

export type AdminTransactionItem = {
  id: string
  vendorName: string
  vendorEmail: string
  plan: string
  amount: number
  status: PaymentStatus
  date: string
}

export type AdminPageResult<T> = {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export type AdminServicePageResult = AdminPageResult<AdminServiceItem> & {
  categories: string[]
}

export type AdminListResponse<T> =
  ({ success: true } & AdminPageResult<T>) | { success: false; message: string }

export type AdminServiceListResponse =
  | ({ success: true } & AdminServicePageResult)
  | { success: false; message: string }

export type AdminActionResponse =
  { success: true; message: string } | { success: false; message: string }
