// Mirrors of the backend's own constants (src/modules/**/permissions.js,
// allergens.js, *.validation.js). The ONE copy in this app — every label and
// gate derives from here, so a backend addition is a one-file change.

export const ROLES = {
  OWNER: "owner",
  MANAGER: "manager",
  SHIFT_MANAGER: "shift_manager",
  SERVER: "server",
  CHEF: "chef",
} as const
export type Role = (typeof ROLES)[keyof typeof ROLES]
export type StaffRole = Exclude<Role, "owner">

export const STAFF_ROLES: StaffRole[] = ["manager", "shift_manager", "server", "chef"]

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  shift_manager: "Shift manager",
  server: "Server",
  chef: "Chef",
}

export const ROLE_RANK: Record<Role, number> = {
  owner: 4,
  manager: 3,
  shift_manager: 2,
  server: 1,
  chef: 1,
}

export const PERMISSIONS = {
  VIEW_INVENTORY: "view_inventory",
  MANAGE_INVENTORY: "manage_inventory",
  REQUEST_STOCK_ORDER: "request_stock_order",
  MANAGE_STOCK_ORDERS: "manage_stock_orders",
  MANAGE_STAFF: "manage_staff",
  ACCESS_TILL: "access_till",
  PERFORM_HEALTH_SAFETY: "perform_health_safety",
  GRANT_PERMISSIONS: "grant_permissions",
  VIEW_REPORTS: "view_reports",
  MANAGE_ROTA: "manage_rota",
  MANAGE_MENU: "manage_menu",
  APPLY_DISCOUNT: "apply_discount",
  VIEW_KDS: "view_kds",
} as const
export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]
export const ALL_PERMISSIONS = Object.values(PERMISSIONS) as Permission[]

export const PERMISSION_LABELS: Record<Permission, { label: string; description: string }> = {
  view_inventory: { label: "View stock", description: "See stock levels, suppliers and wastage" },
  manage_inventory: { label: "Manage stock", description: "Edit stock items, suppliers, receive deliveries" },
  request_stock_order: { label: "Request stock", description: "Ask for more stock to be ordered" },
  manage_stock_orders: { label: "Manage stock orders", description: "Place and manage purchase orders" },
  manage_staff: { label: "Manage staff", description: "Add, edit and deactivate lower-ranked staff" },
  access_till: { label: "Use the till", description: "Take orders and payments" },
  perform_health_safety: { label: "Health & safety", description: "Scan items and print expiry labels" },
  grant_permissions: { label: "Grant permissions", description: "Give extra permissions to lower-ranked staff" },
  view_reports: { label: "View reports", description: "See the shop's income, expenses and best sellers" },
  manage_rota: { label: "Manage rota", description: "Schedule shifts and approve swaps" },
  manage_menu: { label: "Manage shop menu", description: "Change prices and availability for this shop" },
  apply_discount: { label: "Discounts & refunds", description: "Discount orders and issue refunds" },
  view_kds: { label: "Kitchen screen", description: "See and update kitchen tickets" },
}

// Defaults per role. Overrides only ADD to these — there is no deny-list.
export const ROLE_DEFAULT_PERMISSIONS: Record<StaffRole, Permission[]> = {
  manager: [
    "view_inventory",
    "manage_inventory",
    "manage_stock_orders",
    "manage_staff",
    "access_till",
    "perform_health_safety",
    "grant_permissions",
    "manage_rota",
    "manage_menu",
    "apply_discount",
    "view_reports",
    "view_kds",
  ],
  shift_manager: ["access_till", "perform_health_safety", "apply_discount", "view_kds"],
  server: ["access_till", "perform_health_safety"],
  chef: ["view_inventory", "request_stock_order", "perform_health_safety", "view_kds"],
}

export const ALLERGENS = [
  "celery",
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "lupin",
  "milk",
  "molluscs",
  "mustard",
  "tree_nuts",
  "peanuts",
  "sesame",
  "soybeans",
  "sulphites",
] as const
export type Allergen = (typeof ALLERGENS)[number]

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  celery: "Celery",
  gluten: "Gluten",
  crustaceans: "Crustaceans",
  eggs: "Eggs",
  fish: "Fish",
  lupin: "Lupin",
  milk: "Milk",
  molluscs: "Molluscs",
  mustard: "Mustard",
  tree_nuts: "Tree nuts",
  peanuts: "Peanuts",
  sesame: "Sesame",
  soybeans: "Soya",
  sulphites: "Sulphites",
}

/**
 * The units stock can be counted in (backend inventory/units.js). Recipes
 * measure each in its smallest unit — kg/g stock in g, l/ml in ml, pcs in pcs —
 * and the API converts when a sale deducts it. Older stock may still carry
 * another unit; that keeps working 1:1.
 */
export const INVENTORY_UNITS = ["kg", "g", "l", "ml", "pcs"] as const
export const INVENTORY_UNIT_LABELS: Record<(typeof INVENTORY_UNITS)[number], string> = {
  kg: "Kilograms (kg)",
  g: "Grams (g)",
  l: "Litres (l)",
  ml: "Millilitres (ml)",
  pcs: "Pieces (pcs)",
}

export const BUSINESS_TYPES = ["single", "chain"] as const
export type BusinessType = (typeof BUSINESS_TYPES)[number]

export const CARD_PAYMENT_MODES = ["platform", "own"] as const
export type CardPaymentMode = (typeof CARD_PAYMENT_MODES)[number]

export const ADDON_TYPES = ["health_safety"] as const
export type AddonType = (typeof ADDON_TYPES)[number]
export const ADDON_LABELS: Record<AddonType, { label: string; description: string }> = {
  health_safety: {
    label: "Health & safety",
    description: "Barcode scanning, expiry dates and printed food labels.",
  },
}
