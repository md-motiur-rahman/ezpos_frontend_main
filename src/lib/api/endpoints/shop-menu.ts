import { api } from "../client"
import type { LocalMenuItem, MenuVariant, RecipeIngredient, ResolvedMenuItem, ShopMenuCategory } from "../types"
import type { MenuItemInput } from "./menu"

// A shop's view of the menu. Reads are open to anyone in scope; every write
// needs manage_menu (the owner always has it).
const base = (shopId: string) => `/api/shops/${shopId}/menu`

export const getResolvedMenu = (shopId: string) => api<ResolvedMenuItem[]>(base(shopId))
export const listShopCategories = (shopId: string) =>
  api<ShopMenuCategory[]>(`${base(shopId)}/categories`)

// Overrides on master items / variants / modifier options. DELETE reverts to master.
export const setItemOverride = (
  shopId: string,
  menuItemId: string,
  input: { isEnabled?: boolean; priceOverride?: number }
) => api(`${base(shopId)}/overrides/${menuItemId}`, { method: "PATCH", body: input })
export const clearItemOverride = (shopId: string, menuItemId: string) =>
  api(`${base(shopId)}/overrides/${menuItemId}`, { method: "DELETE" })

export const setVariantOverride = (
  shopId: string,
  variantId: string,
  input: { isEnabled?: boolean; priceOverride?: number }
) => api(`${base(shopId)}/variants/${variantId}`, { method: "PATCH", body: input })
export const clearVariantOverride = (shopId: string, variantId: string) =>
  api(`${base(shopId)}/variants/${variantId}`, { method: "DELETE" })

export const setOptionOverride = (
  shopId: string,
  optionId: string,
  input: { isEnabled?: boolean; priceDeltaOverride?: number }
) => api(`${base(shopId)}/modifier-options/${optionId}`, { method: "PATCH", body: input })
export const clearOptionOverride = (shopId: string, optionId: string) =>
  api(`${base(shopId)}/modifier-options/${optionId}`, { method: "DELETE" })

// Shop-only items — exist in this shop alone.
export const listLocalItems = (shopId: string) => api<LocalMenuItem[]>(`${base(shopId)}/items`)
export const createLocalItem = (shopId: string, input: MenuItemInput) =>
  api<LocalMenuItem>(`${base(shopId)}/items`, { method: "POST", body: input })
export const updateLocalItem = (shopId: string, itemId: string, input: Partial<MenuItemInput>) =>
  api<LocalMenuItem>(`${base(shopId)}/items/${itemId}`, { method: "PATCH", body: input })
export const deleteLocalItem = (shopId: string, itemId: string) =>
  api(`${base(shopId)}/items/${itemId}`, { method: "DELETE" })

export const listLocalVariants = (shopId: string, itemId: string) =>
  api<MenuVariant[]>(`${base(shopId)}/items/${itemId}/variants`)
export const createLocalVariant = (
  shopId: string,
  itemId: string,
  input: { name: string; price: number; displayOrder?: number }
) => api<MenuVariant>(`${base(shopId)}/items/${itemId}/variants`, { method: "POST", body: input })
export const deleteLocalVariant = (shopId: string, itemId: string, variantId: string) =>
  api(`${base(shopId)}/items/${itemId}/variants/${variantId}`, { method: "DELETE" })

export const listLocalRecipe = (shopId: string, itemId: string) =>
  api<RecipeIngredient[]>(`${base(shopId)}/items/${itemId}/ingredients`)
export const addLocalRecipeIngredient = (shopId: string, itemId: string, ingredientId: string, quantity: number) =>
  api(`${base(shopId)}/items/${itemId}/ingredients/${ingredientId}`, { method: "POST", body: { quantity } })
export const updateLocalRecipeQuantity = (shopId: string, itemId: string, ingredientId: string, quantity: number) =>
  api(`${base(shopId)}/items/${itemId}/ingredients/${ingredientId}`, { method: "PATCH", body: { quantity } })
export const removeLocalRecipeIngredient = (shopId: string, itemId: string, ingredientId: string) =>
  api(`${base(shopId)}/items/${itemId}/ingredients/${ingredientId}`, { method: "DELETE" })

export const attachLocalModifierGroup = (shopId: string, itemId: string, groupId: string) =>
  api(`${base(shopId)}/items/${itemId}/modifier-groups/${groupId}`, { method: "POST" })
export const detachLocalModifierGroup = (shopId: string, itemId: string, groupId: string) =>
  api(`${base(shopId)}/items/${itemId}/modifier-groups/${groupId}`, { method: "DELETE" })
