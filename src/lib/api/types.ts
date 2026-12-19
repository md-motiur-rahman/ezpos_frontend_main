import type {
  AddonType,
  Allergen,
  BusinessType,
  CardPaymentMode,
  Permission,
  StaffRole,
} from "@/lib/constants"

// Response shapes, verified against the running API (the server is the
// authority when docs/API_REFERENCE.md disagrees).

export interface Me {
  id: string
  email: string
  fullName: string
  emailVerified: boolean
  pendingEmail: string | null
}

export interface Company {
  id: string
  name: string
  addressLine1: string
  addressLine2: string | null
  city: string
  postcode: string
  country: string
  phone: string
  vatNumber: string | null
  companyNumber: string | null
  businessType: BusinessType | null
  cardPaymentMode: CardPaymentMode
  trialEndsAt: string | null
  hasPaymentMethod: boolean
  subscriptionStatus: string | null
  gracePeriodEndsAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Shop {
  id: string
  name: string
  addressLine1: string
  addressLine2: string | null
  city: string
  postcode: string
  country: string
  phone: string
  kdsEnabled: boolean
  rotaEnabled: boolean
  vatRegistered: boolean
  defaultVatRate: number | null
  createdAt: string
  updatedAt: string
}

export interface ShopAddon {
  id: string
  shopId: string
  addonType: AddonType
  createdAt: string
  updatedAt: string
}

export interface Invoice {
  id: string
  number: string | null
  status: string
  amountDue: number // minor units (pence)
  amountPaid: number
  currency: string
  created: string
  hostedInvoiceUrl: string | null
  invoicePdf: string | null
}

export interface DashboardSummary {
  days: number
  shopCount: number
  series: { date: string; revenue: number; expense: number; orderCount: number }[]
  shopBreakdown: { shopId: string; shopName: string; revenue: number }[]
  totals: { revenue: number; expense: number; orderCount: number; net: number }
}

export interface Staff {
  id: string
  shopId: string
  fullName: string
  role: StaffRole
  staffIdCode: string
  createdAt: string
  updatedAt: string
}

export interface StaffCreated extends Staff {
  pin: string // returned once: at creation, or when the PIN is reset
}

export interface EffectivePermissions {
  staffId: string
  role: StaffRole
  permissions: Permission[]
}

export interface PermissionAuditEntry {
  id: string
  staffId: string
  permission: Permission
  grantedByType: "owner" | "staff"
  grantedById: string
  grantedAt: string
  revokedByType: "owner" | "staff" | null
  revokedById: string | null
  revokedAt: string | null
}

export interface MenuCategory {
  id: string
  companyId: string
  name: string
  displayOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface MenuItem {
  id: string
  categoryId: string
  name: string
  description: string | null
  price: number
  displayOrder: number
  isActive: boolean
  allergens: Allergen[]
  createdAt: string
  updatedAt: string
}

export interface MenuVariant {
  id: string
  menuItemId: string | null
  name: string
  price: number
  displayOrder: number
  createdAt: string
  updatedAt: string
}

export interface ModifierGroup {
  id: string
  companyId: string
  name: string
  minSelections: number
  maxSelections: number
  createdAt: string
  updatedAt: string
}

export interface ModifierOption {
  id: string
  modifierGroupId: string
  name: string
  priceDelta: number
  displayOrder: number
  createdAt: string
  updatedAt: string
}

export interface Ingredient {
  id: string
  companyId: string
  name: string
  unit: string
  allergens: Allergen[]
  /** Shops holding live stock of it. Only on the company ingredient list. */
  stockShopIds?: string[]
  createdAt: string
  updatedAt: string
}

export interface RecipeIngredient extends Ingredient {
  quantity: number
}

// A modifier group as attached to an item (master management view AND the
// resolved shop menu share this shape). `price` is the option's EFFECTIVE
// delta, after any shop override.
export interface AttachedModifierGroup {
  id: string
  name: string
  minSelections: number
  maxSelections: number
  options: {
    id: string
    name: string
    price: number
    masterPriceDelta: number
    isEnabled: boolean
  }[]
}

// --- Shop menu ------------------------------------------------------------

export interface ShopMenuCategory {
  id: string
  name: string
  displayOrder: number
}

export interface ResolvedVariant {
  id: string
  name: string
  price: number
  masterPrice: number | null
  isEnabled: boolean
  displayOrder: number
}

/** THE till's source of pricing — every shop override already applied. */
export interface ResolvedMenuItem {
  id: string
  /** master → order with menuItemId; local → order with shopMenuItemId. Never both. */
  source: "master" | "local"
  categoryId: string
  name: string
  description: string | null
  price: number
  masterPrice: number | null
  isEnabled: boolean
  displayOrder: number
  variants: ResolvedVariant[]
  modifierGroups: AttachedModifierGroup[]
  allergens: Allergen[]
}

// --- Orders / till ---------------------------------------------------------

export type OrderStatus = "open" | "cancelled" | "partially_paid" | "paid" | "partially_refunded" | "refunded"
export type OrderItemStatus = "pending" | "in_progress" | "ready" | "served"
export type OrderType = "dine_in" | "takeaway"

export interface Discount {
  type: "percentage" | "fixed"
  value: number
  reason: string | null
  appliedByActorType: "owner" | "staff"
  appliedByActorId: string
  appliedAt: string
}

export interface OrderItem {
  id: string
  menuItemId: string | null
  shopMenuItemId: string | null
  variantId: string | null
  itemName: string
  variantName: string | null
  quantity: number
  unitPrice: number
  modifiers: { id: string; modifierOptionId: string; name: string; priceDelta: number }[]
  lineTotal: number // pre-discount
  discount: Discount | null
  total: number // post-discount
  void: { voidedAt: string; reason: string | null; wasPrepped: boolean } | null
  status: OrderItemStatus
  statusUpdatedAt: string | null
  createdAt: string
}

export interface Refund {
  id: string
  amount: number
  reason: string | null
  providerReference: string | null
  createdAt: string
}

export interface Payment {
  id: string
  method: "cash" | "card"
  amount: number
  amountTendered: number | null
  change: number | null
  providerReference: string | null
  refunds: Refund[]
  amountRefunded: number
  netAmount: number // still refundable against this payment
  createdAt: string
}

/** Full order detail — every money field is the API's; never recompute. */
export interface Order {
  id: string
  shopId: string
  type: OrderType
  tableNumber: string | null
  customerName: string | null
  status: OrderStatus
  orderNumber: number | null
  orderDate: string // calendar date string
  items: OrderItem[]
  subtotal: number
  itemDiscountTotal: number
  discount: Discount | null
  discountAmount: number
  total: number // VAT-inclusive
  vatRate: number | null // null = never calculated (not 0%)
  vatExclusiveAmount: number
  vatAmount: number
  cancellation: { cancelledAt: string; reason: string | null; wasPrepped: boolean } | null
  payments: Payment[]
  amountPaid: number // gross
  amountRefunded: number
  netAmountPaid: number
  balanceDue: number
  createdAt: string
  updatedAt: string
}

/** Order list rows carry no items and no money. */
export interface OrderSummary {
  id: string
  type: OrderType
  tableNumber: string | null
  customerName: string | null
  status: OrderStatus
  itemCount: number
  orderNumber: number | null
  orderDate: string
  createdAt: string
}

/** Kitchen view: same order with every money field stripped. */
export interface KdsOrder {
  id: string
  shopId: string
  orderNumber: number | null
  orderDate: string
  type: OrderType
  tableNumber: string | null
  customerName: string | null
  status: OrderStatus
  kitchenStatus: OrderItemStatus | null
  items: {
    id: string
    itemName: string
    variantName: string | null
    quantity: number
    modifiers: { id: string; name: string }[]
    status: OrderItemStatus
    void: unknown | null
  }[]
  cancellation: unknown | null
  createdAt: string
  updatedAt: string
}

export interface ReceiptInfo {
  name: string
  addressLine1: string
  addressLine2: string | null
  city: string
  postcode: string
  phone: string
}

export interface StaffSession {
  sessionToken: string
  staff: { id: string; fullName: string; role: StaffRole; shopId: string }
}

export interface LocalMenuItem {
  id: string
  shopId: string
  categoryId: string
  name: string
  description: string | null
  price: number
  displayOrder: number
  allergens: Allergen[]
  createdAt: string
  updatedAt: string
}

// --- back of house (Phase D) -------------------------------------------------

export interface InventoryItem {
  id: string
  shopId: string
  name: string
  unit: string
  quantityOnHand: number
  lowStockThreshold: number | null
  isLowStock: boolean // derived by the API
  shelfLifeDays: number | null // sealed
  shelfLifeOpenedDays: number | null // once opened/prepped
  sku: string | null
  /** The recipe ingredient this stock stands for (made by the API). */
  ingredientId: string | null
  allergens: Allergen[]
  createdAt: string
  updatedAt: string
}

/** A row of the owner-only cross-shop overview. */
export interface InventoryOverviewItem extends Omit<InventoryItem, "ingredientId" | "allergens"> {
  shopName: string
}

export interface Supplier {
  id: string
  shopId: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface ItemSupplier extends Supplier {
  isDefault: boolean
}

export interface PurchaseOrderSummary {
  id: string
  shopId: string
  supplierId: string | null
  supplierName: string | null
  orderedAt: string
  notes: string | null
  itemCount: number
  totalCost: number
  createdAt: string
  updatedAt: string
}

export interface PurchaseOrderLine {
  id: string
  inventoryItemId: string
  itemName: string
  unit: string
  orderedQuantity: number
  unitCost: number | null
  receivedQuantity: number
  discrepancy: number // received − ordered; negative = still short
  hasDiscrepancy: boolean
  createdAt: string
}

export interface StockReceipt {
  id: string
  receivedAt: string
  notes: string | null
  items: { id: string; purchaseOrderItemId: string; itemName: string; unit: string; quantityReceived: number; createdAt: string }[]
  createdAt: string
  updatedAt: string
}

export interface PurchaseOrder extends Omit<PurchaseOrderSummary, "itemCount"> {
  items: PurchaseOrderLine[]
  receipts: StockReceipt[]
}

export type WastageReason = "spoiled" | "damaged" | "expired" | "prep_error" | "other"

export interface WastageLogSummary {
  id: string
  shopId: string
  wastedAt: string
  notes: string | null
  itemCount: number
  createdAt: string
  updatedAt: string
}

export interface WastageLog extends Omit<WastageLogSummary, "itemCount"> {
  items: {
    id: string
    inventoryItemId: string
    itemName: string
    unit: string
    quantityWasted: number
    reason: WastageReason
    notes: string | null
    createdAt: string
  }[]
}

export type ScanState = "sealed" | "opened"

export interface InventoryScan {
  id: string
  shopId: string
  inventoryItemId: string
  itemName: string
  unit: string
  sku: string
  state: ScanState
  shelfLifeDaysUsed: number
  scannedAt: string
  expiresOn: string // calendar date YYYY-MM-DD
  createdAt: string
  updatedAt: string
}

export interface ScanPrint {
  id: string
  scanId: string
  printedAt: string
  label: { itemName: string; sku: string; expiresOn: string }
}

export interface ScanResolution {
  id: string
  scanId: string
  wastageLogId: string | null
  notes: string | null
  resolvedAt: string
  createdAt: string
  updatedAt: string
}

export interface Shift {
  id: string
  staffId: string
  startTime: string
  endTime: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type SwapStatus = "pending" | "approved" | "rejected"

export interface SwapRequest {
  id: string
  shiftId: string
  fromStaffId: string
  toStaffId: string
  requestedByType: "owner" | "staff"
  requestedById: string
  status: SwapStatus
  decidedByType: "owner" | "staff" | null
  decidedById: string | null
  decidedAt: string | null
  notes: string | null
  createdAt: string
}

export interface AttendanceRecord {
  id: string
  staffId: string
  clockedInAt: string
  clockedOutAt: string | null
  createdAt: string
}

export interface AttendanceComparison {
  shiftId: string | null // null = clocked in with no rota shift
  staffId: string
  scheduledStart: string | null
  scheduledEnd: string | null
  clockedInAt: string | null
  clockedOutAt: string | null
  status: "no_show" | "completed" | "in_progress" | "unscheduled"
}
