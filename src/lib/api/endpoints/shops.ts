import type { AddonType } from "@/lib/constants"
import { api } from "../client"
import type { Shop, ShopAddon } from "../types"

export interface ShopInput {
  name: string
  addressLine1: string
  addressLine2?: string
  city: string
  postcode: string
  country: string
  phone: string
  kdsEnabled?: boolean
  rotaEnabled?: boolean
  vatRegistered: boolean
  defaultVatRate?: number
  /** Explicit agreement to end the free trial early when adding a shop mid-trial. */
  confirmTrialEnd?: boolean
}

export const listShops = () => api<Shop[]>("/api/shops")

export const getShop = (shopId: string) => api<Shop>(`/api/shops/${shopId}`)

export const createShop = (input: ShopInput) =>
  api<Shop>("/api/shops", { method: "POST", body: input })

export const updateShop = (shopId: string, input: Partial<ShopInput>) =>
  api<Shop>(`/api/shops/${shopId}`, { method: "PATCH", body: input })

export const closeShop = (shopId: string) =>
  api<void>(`/api/shops/${shopId}`, { method: "DELETE" })

export const listAddons = (shopId: string) => api<ShopAddon[]>(`/api/shops/${shopId}/addons`)

export const activateAddon = (shopId: string, addonType: AddonType) =>
  api<ShopAddon>(`/api/shops/${shopId}/addons`, { method: "POST", body: { addonType } })

export const deactivateAddon = (shopId: string, addonType: AddonType) =>
  api<void>(`/api/shops/${shopId}/addons/${addonType}`, { method: "DELETE" })
