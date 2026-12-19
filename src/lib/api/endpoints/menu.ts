import type { Allergen } from "@/lib/constants"
import { api } from "../client"
import type {
  AttachedModifierGroup,
  Ingredient,
  MenuCategory,
  MenuItem,
  MenuVariant,
  ModifierGroup,
  ModifierOption,
  RecipeIngredient,
} from "../types"

// Master menu — company-level, owner only. All under /api/companies/mine.
const base = "/api/companies/mine"

// Categories
export const listCategories = () => api<MenuCategory[]>(`${base}/menu-categories`)
export const createCategory = (input: { name: string; displayOrder?: number }) =>
  api<MenuCategory>(`${base}/menu-categories`, { method: "POST", body: input })
export const updateCategory = (
  id: string,
  input: Partial<{ name: string; displayOrder: number; isActive: boolean }>
) => api<MenuCategory>(`${base}/menu-categories/${id}`, { method: "PATCH", body: input })
export const deleteCategory = (id: string) =>
  api<void>(`${base}/menu-categories/${id}`, { method: "DELETE" })

// Items
export interface MenuItemInput {
  categoryId: string
  name: string
  description?: string
  price: number
  displayOrder?: number
  allergens?: Allergen[]
}
export const listItems = (categoryId?: string) =>
  api<MenuItem[]>(`${base}/menu-items`, { query: { categoryId } })
export const getItem = (id: string) => api<MenuItem>(`${base}/menu-items/${id}`)
export const createItem = (input: MenuItemInput) =>
  api<MenuItem>(`${base}/menu-items`, { method: "POST", body: input })
export const updateItem = (id: string, input: Partial<MenuItemInput & { isActive: boolean }>) =>
  api<MenuItem>(`${base}/menu-items/${id}`, { method: "PATCH", body: input })
export const deleteItem = (id: string) => api<void>(`${base}/menu-items/${id}`, { method: "DELETE" })

// Variants (sizes) — a variant's price REPLACES the item price.
export const listVariants = (itemId: string) =>
  api<MenuVariant[]>(`${base}/menu-items/${itemId}/variants`)
export const createVariant = (itemId: string, input: { name: string; price: number; displayOrder?: number }) =>
  api<MenuVariant>(`${base}/menu-items/${itemId}/variants`, { method: "POST", body: input })
export const updateVariant = (
  itemId: string,
  variantId: string,
  input: Partial<{ name: string; price: number; displayOrder: number }>
) =>
  api<MenuVariant>(`${base}/menu-items/${itemId}/variants/${variantId}`, {
    method: "PATCH",
    body: input,
  })
export const deleteVariant = (itemId: string, variantId: string) =>
  api<void>(`${base}/menu-items/${itemId}/variants/${variantId}`, { method: "DELETE" })

// Modifier groups and options — option priceDelta ADDS to the price.
export const listModifierGroups = () => api<ModifierGroup[]>(`${base}/modifier-groups`)
export const createModifierGroup = (input: { name: string; minSelections?: number; maxSelections?: number }) =>
  api<ModifierGroup>(`${base}/modifier-groups`, { method: "POST", body: input })
export const updateModifierGroup = (
  id: string,
  input: Partial<{ name: string; minSelections: number; maxSelections: number }>
) => api<ModifierGroup>(`${base}/modifier-groups/${id}`, { method: "PATCH", body: input })
export const deleteModifierGroup = (id: string) =>
  api<void>(`${base}/modifier-groups/${id}`, { method: "DELETE" })

export const listModifierOptions = (groupId: string) =>
  api<ModifierOption[]>(`${base}/modifier-groups/${groupId}/options`)
export const createModifierOption = (
  groupId: string,
  input: { name: string; priceDelta?: number; displayOrder?: number }
) => api<ModifierOption>(`${base}/modifier-groups/${groupId}/options`, { method: "POST", body: input })
export const updateModifierOption = (
  groupId: string,
  optionId: string,
  input: Partial<{ name: string; priceDelta: number; displayOrder: number }>
) =>
  api<ModifierOption>(`${base}/modifier-groups/${groupId}/options/${optionId}`, {
    method: "PATCH",
    body: input,
  })
export const deleteModifierOption = (groupId: string, optionId: string) =>
  api<void>(`${base}/modifier-groups/${groupId}/options/${optionId}`, { method: "DELETE" })

export const listItemModifierGroups = (itemId: string) =>
  api<AttachedModifierGroup[]>(`${base}/menu-items/${itemId}/modifier-groups`)
export const attachModifierGroup = (itemId: string, groupId: string) =>
  api(`${base}/menu-items/${itemId}/modifier-groups/${groupId}`, { method: "POST" })
export const detachModifierGroup = (itemId: string, groupId: string) =>
  api(`${base}/menu-items/${itemId}/modifier-groups/${groupId}`, { method: "DELETE" })

// Ingredients
export const listIngredients = () => api<Ingredient[]>(`${base}/ingredients`)
export const createIngredient = (input: { name: string; unit: string; allergens?: Allergen[] }) =>
  api<Ingredient>(`${base}/ingredients`, { method: "POST", body: input })
export const updateIngredient = (
  id: string,
  input: Partial<{ name: string; unit: string; allergens: Allergen[] }>
) => api<Ingredient>(`${base}/ingredients/${id}`, { method: "PATCH", body: input })
export const deleteIngredient = (id: string) =>
  api<void>(`${base}/ingredients/${id}`, { method: "DELETE" })

// Recipes — quantities ADD UP across item + variant + modifier option.
export type RecipeOwner =
  | { kind: "item"; itemId: string }
  | { kind: "variant"; itemId: string; variantId: string }
  | { kind: "option"; groupId: string; optionId: string }

function recipePath(owner: RecipeOwner) {
  switch (owner.kind) {
    case "item":
      return `${base}/menu-items/${owner.itemId}/ingredients`
    case "variant":
      return `${base}/menu-items/${owner.itemId}/variants/${owner.variantId}/ingredients`
    case "option":
      return `${base}/modifier-groups/${owner.groupId}/options/${owner.optionId}/ingredients`
  }
}

export const listRecipe = (owner: RecipeOwner) => api<RecipeIngredient[]>(recipePath(owner))
export const addRecipeIngredient = (owner: RecipeOwner, ingredientId: string, quantity: number) =>
  api(`${recipePath(owner)}/${ingredientId}`, { method: "POST", body: { quantity } })
export const updateRecipeQuantity = (owner: RecipeOwner, ingredientId: string, quantity: number) =>
  api(`${recipePath(owner)}/${ingredientId}`, { method: "PATCH", body: { quantity } })
export const removeRecipeIngredient = (owner: RecipeOwner, ingredientId: string) =>
  api(`${recipePath(owner)}/${ingredientId}`, { method: "DELETE" })
