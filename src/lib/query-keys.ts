// One place for TanStack Query cache keys, so a mutation can invalidate
// exactly what it changed.
export const qk = {
  me: ["me"] as const,
  company: ["company"] as const,
  billingHistory: ["company", "billing-history"] as const,
  dashboard: (days: number) => ["company", "dashboard", days] as const,
  shops: ["shops"] as const,
  shop: (shopId: string) => ["shops", shopId] as const,
  addons: (shopId: string) => ["shops", shopId, "addons"] as const,
  staff: (shopId: string) => ["shops", shopId, "staff"] as const,
  permissions: (staffId: string) => ["staff", staffId, "permissions"] as const,
  auditLog: (shopId: string) => ["shops", shopId, "audit-log"] as const,
  categories: ["menu", "categories"] as const,
  items: ["menu", "items"] as const,
  item: (itemId: string) => ["menu", "items", itemId] as const,
  variants: (itemId: string) => ["menu", "items", itemId, "variants"] as const,
  itemModifierGroups: (itemId: string) => ["menu", "items", itemId, "modifier-groups"] as const,
  modifierGroups: ["menu", "modifier-groups"] as const,
  modifierOptions: (groupId: string) => ["menu", "modifier-groups", groupId, "options"] as const,
  ingredients: ["menu", "ingredients"] as const,
  recipe: (ownerKey: string) => ["menu", "recipe", ownerKey] as const,
  shopMenu: (shopId: string) => ["shops", shopId, "menu"] as const,
  shopCategories: (shopId: string) => ["shops", shopId, "menu", "categories"] as const,
  localItems: (shopId: string) => ["shops", shopId, "menu", "local-items"] as const,
  localVariants: (shopId: string, itemId: string) =>
    ["shops", shopId, "menu", "local-items", itemId, "variants"] as const,
}

// The counter runs on a staff token, so its cache lives under its own root —
// signing out clears ["counter"] without touching the owner's data.
export const ck = {
  receiptInfo: (shopId: string) => ["counter", shopId, "receipt-info"] as const,
  menu: (shopId: string) => ["counter", shopId, "menu"] as const,
  categories: (shopId: string) => ["counter", shopId, "categories"] as const,
  orders: (shopId: string) => ["counter", shopId, "orders"] as const,
  order: (shopId: string, orderId: string) => ["counter", shopId, "orders", orderId] as const,
  kitchen: (shopId: string) => ["counter", shopId, "kitchen"] as const,
}
