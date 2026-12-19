import type { Permission, StaffRole } from "@/lib/constants"
import { api } from "../client"
import type { EffectivePermissions, PermissionAuditEntry, Staff, StaffCreated } from "../types"

/** Readable by anyone in the shop, so the counter passes its staff token. */
export const listStaff = (shopId: string, token?: string) => api<Staff[]>(`/api/shops/${shopId}/staff`, { token })

export const createStaff = (shopId: string, input: { fullName: string; role: StaffRole }) =>
  api<StaffCreated>(`/api/shops/${shopId}/staff`, { method: "POST", body: input })

export const updateStaff = (
  shopId: string,
  staffId: string,
  input: Partial<{ fullName: string; role: StaffRole }>
) => api<Staff>(`/api/shops/${shopId}/staff/${staffId}`, { method: "PATCH", body: input })

export const deactivateStaff = (shopId: string, staffId: string) =>
  api<void>(`/api/shops/${shopId}/staff/${staffId}`, { method: "DELETE" })

// Permission overrides are addressed by staff id alone — no shop id.
export const getEffectivePermissions = (staffId: string) =>
  api<EffectivePermissions>(`/api/staff-permissions/${staffId}`)

export const grantPermission = (staffId: string, permission: Permission) =>
  api(`/api/staff-permissions/${staffId}`, { method: "POST", body: { permission } })

export const revokePermission = (staffId: string, permission: Permission) =>
  api(`/api/staff-permissions/${staffId}/${permission}`, { method: "DELETE" })

export const getPermissionAuditLog = (shopId: string, limit = 50) =>
  api<PermissionAuditEntry[]>(`/api/staff-permissions/shop/${shopId}/audit-log`, {
    query: { limit },
  })
