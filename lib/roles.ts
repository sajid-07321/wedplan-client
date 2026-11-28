export type Role = "customer" | "vendor" | "admin"

export function normalizeRole(value: unknown): Role {
  return value === "vendor" || value === "admin" ? value : "customer"
}

export function getAppRole(
  user: { accountType?: unknown; role?: unknown } | null | undefined
): Role {
  return normalizeRole(user?.accountType ?? user?.role)
}
