import { api } from "../client"
import type {
  AttendanceComparison,
  AttendanceRecord,
  IngredientLink,
  InventoryItem,
  InventoryOverviewItem,
  InventoryScan,
  ItemSupplier,
  PurchaseOrder,
  PurchaseOrderSummary,
  ScanPrint,
  ScanResolution,
  ScanState,
  Shift,
  Supplier,
  SwapRequest,
  SwapStatus,
  WastageLog,
  WastageLogSummary,
  WastageReason,
} from "../types"

// Back of house: inventory, suppliers, purchasing, wastage, health & safety
// and rota. Every route accepts the owner's token OR a staff session, so each
// function takes an optional staff token as its LAST argument — left out, the
// call goes out as the signed-in owner.

const shop = (shopId: string) => `/api/shops/${shopId}`

// --- inventory items ---------------------------------------------------------

export interface InventoryItemInput {
  name: string
  unit: string
  quantityOnHand?: number
  lowStockThreshold?: number | null
  shelfLifeDays?: number | null
  shelfLifeOpenedDays?: number | null
  sku?: string | null
}

export const listInventoryItems = (shopId: string, token?: string) =>
  api<InventoryItem[]>(`${shop(shopId)}/inventory-items`, { token })

export const createInventoryItem = (shopId: string, input: InventoryItemInput, token?: string) =>
  api<InventoryItem>(`${shop(shopId)}/inventory-items`, { method: "POST", body: input, token })

export const updateInventoryItem = (
  shopId: string,
  itemId: string,
  input: Partial<InventoryItemInput>,
  token?: string
) => api<InventoryItem>(`${shop(shopId)}/inventory-items/${itemId}`, { method: "PATCH", body: input, token })

export const addStock = (shopId: string, itemId: string, amount: number, token?: string) =>
  api<InventoryItem>(`${shop(shopId)}/inventory-items/${itemId}/add-stock`, {
    method: "POST",
    body: { amount },
    token,
  })

export const deleteInventoryItem = (shopId: string, itemId: string, token?: string) =>
  api(`${shop(shopId)}/inventory-items/${itemId}`, { method: "DELETE", token })

export const listItemSuppliers = (shopId: string, itemId: string, token?: string) =>
  api<ItemSupplier[]>(`${shop(shopId)}/inventory-items/${itemId}/suppliers`, { token })

export const linkItemSupplier = (shopId: string, itemId: string, supplierId: string, isDefault: boolean, token?: string) =>
  api(`${shop(shopId)}/inventory-items/${itemId}/suppliers/${supplierId}`, {
    method: "POST",
    body: { isDefault },
    token,
  })

export const setDefaultItemSupplier = (shopId: string, itemId: string, supplierId: string, token?: string) =>
  api(`${shop(shopId)}/inventory-items/${itemId}/suppliers/${supplierId}`, {
    method: "PATCH",
    body: { isDefault: true },
    token,
  })

export const unlinkItemSupplier = (shopId: string, itemId: string, supplierId: string, token?: string) =>
  api(`${shop(shopId)}/inventory-items/${itemId}/suppliers/${supplierId}`, { method: "DELETE", token })

export const listIngredientLinks = (shopId: string, itemId: string, token?: string) =>
  api<IngredientLink[]>(`${shop(shopId)}/inventory-items/${itemId}/ingredient-links`, { token })

export const linkIngredient = (
  shopId: string,
  itemId: string,
  ingredientId: string,
  conversionFactor: number,
  token?: string
) =>
  api(`${shop(shopId)}/inventory-items/${itemId}/ingredient-links/${ingredientId}`, {
    method: "POST",
    body: { conversionFactor },
    token,
  })

export const updateIngredientLink = (
  shopId: string,
  itemId: string,
  ingredientId: string,
  conversionFactor: number,
  token?: string
) =>
  api(`${shop(shopId)}/inventory-items/${itemId}/ingredient-links/${ingredientId}`, {
    method: "PATCH",
    body: { conversionFactor },
    token,
  })

export const unlinkIngredient = (shopId: string, itemId: string, ingredientId: string, token?: string) =>
  api(`${shop(shopId)}/inventory-items/${itemId}/ingredient-links/${ingredientId}`, { method: "DELETE", token })

/** Owner only: every item in every shop. */
export const getInventoryOverview = (lowStockOnly = false) =>
  api<InventoryOverviewItem[]>(`/api/companies/mine/inventory-overview${lowStockOnly ? "?lowStockOnly=true" : ""}`)

// --- suppliers ---------------------------------------------------------------

export interface SupplierInput {
  name: string
  contactName?: string
  phone?: string
  email?: string
  notes?: string
}

export const listSuppliers = (shopId: string, token?: string) =>
  api<Supplier[]>(`${shop(shopId)}/suppliers`, { token })

export const createSupplier = (shopId: string, input: SupplierInput, token?: string) =>
  api<Supplier>(`${shop(shopId)}/suppliers`, { method: "POST", body: input, token })

export const updateSupplier = (shopId: string, supplierId: string, input: Partial<SupplierInput>, token?: string) =>
  api<Supplier>(`${shop(shopId)}/suppliers/${supplierId}`, { method: "PATCH", body: input, token })

export const deleteSupplier = (shopId: string, supplierId: string, token?: string) =>
  api(`${shop(shopId)}/suppliers/${supplierId}`, { method: "DELETE", token })

// --- purchase orders & receiving --------------------------------------------

export interface PurchaseOrderInput {
  supplierId?: string
  notes?: string
  items: { inventoryItemId: string; quantity: number; unitCost?: number }[]
}

export const listPurchaseOrders = (shopId: string, token?: string) =>
  api<PurchaseOrderSummary[]>(`${shop(shopId)}/purchase-orders`, { token })

export const getPurchaseOrder = (shopId: string, poId: string, token?: string) =>
  api<PurchaseOrder>(`${shop(shopId)}/purchase-orders/${poId}`, { token })

export const createPurchaseOrder = (shopId: string, input: PurchaseOrderInput, token?: string) =>
  api<PurchaseOrder>(`${shop(shopId)}/purchase-orders`, { method: "POST", body: input, token })

export const deletePurchaseOrder = (shopId: string, poId: string, token?: string) =>
  api(`${shop(shopId)}/purchase-orders/${poId}`, { method: "DELETE", token })

/** Receiving moves stock: each line's quantity is added to the item's stock. */
export const receiveStock = (
  shopId: string,
  poId: string,
  input: { notes?: string; items: { purchaseOrderItemId: string; quantityReceived: number }[] },
  token?: string
) => api<PurchaseOrder>(`${shop(shopId)}/purchase-orders/${poId}/receipts`, { method: "POST", body: input, token })

// --- wastage -----------------------------------------------------------------

export const listWastageLogs = (shopId: string, token?: string) =>
  api<WastageLogSummary[]>(`${shop(shopId)}/wastage-logs`, { token })

export const getWastageLog = (shopId: string, logId: string, token?: string) =>
  api<WastageLog>(`${shop(shopId)}/wastage-logs/${logId}`, { token })

export const createWastageLog = (
  shopId: string,
  input: {
    notes?: string
    items: { inventoryItemId: string; quantityWasted: number; reason: WastageReason; notes?: string }[]
  },
  token?: string
) => api<WastageLog>(`${shop(shopId)}/wastage-logs`, { method: "POST", body: input, token })

// --- health & safety ---------------------------------------------------------

const scans = (shopId: string) => `${shop(shopId)}/inventory-scans`

export const createScan = (shopId: string, input: { sku: string; state: ScanState }, token?: string) =>
  api<InventoryScan>(scans(shopId), { method: "POST", body: input, token })

export const listScans = (shopId: string, token?: string) => api<InventoryScan[]>(scans(shopId), { token })
export const listLatestScans = (shopId: string, token?: string) =>
  api<InventoryScan[]>(`${scans(shopId)}/latest`, { token })
export const listExpiredScans = (shopId: string, token?: string) =>
  api<InventoryScan[]>(`${scans(shopId)}/expired`, { token })

export const printScanLabel = (shopId: string, scanId: string, token?: string) =>
  api<ScanPrint>(`${scans(shopId)}/${scanId}/print`, { method: "POST", token })

export const listScanPrints = (shopId: string, scanId: string, token?: string) =>
  api<ScanPrint[]>(`${scans(shopId)}/${scanId}/prints`, { token })

export const resolveScan = (
  shopId: string,
  scanId: string,
  input: { wastageLogId?: string; notes?: string },
  token?: string
) => api<ScanResolution>(`${scans(shopId)}/${scanId}/resolve`, { method: "POST", body: input, token })

// --- rota --------------------------------------------------------------------

export interface ShiftInput {
  staffId: string
  startTime: string
  endTime: string
  notes?: string
}

const range = (from: Date, to: Date) =>
  `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`

export const listShifts = (shopId: string, from: Date, to: Date, token?: string) =>
  api<Shift[]>(`${shop(shopId)}/rota-shifts?${range(from, to)}`, { token })

export const createShift = (shopId: string, input: ShiftInput, token?: string) =>
  api<Shift>(`${shop(shopId)}/rota-shifts`, { method: "POST", body: input, token })

export const updateShift = (shopId: string, shiftId: string, input: Partial<ShiftInput>, token?: string) =>
  api<Shift>(`${shop(shopId)}/rota-shifts/${shiftId}`, { method: "PATCH", body: input, token })

export const deleteShift = (shopId: string, shiftId: string, token?: string) =>
  api(`${shop(shopId)}/rota-shifts/${shiftId}`, { method: "DELETE", token })

export const listSwapRequests = (shopId: string, status?: SwapStatus, token?: string) =>
  api<SwapRequest[]>(`${shop(shopId)}/swap-requests${status ? `?status=${status}` : ""}`, { token })

export const createSwapRequest = (
  shopId: string,
  input: { shiftId: string; toStaffId: string; notes?: string },
  token?: string
) => api<SwapRequest>(`${shop(shopId)}/swap-requests`, { method: "POST", body: input, token })

export const decideSwapRequest = (shopId: string, requestId: string, decision: "approve" | "reject", token?: string) =>
  api<SwapRequest>(`${shop(shopId)}/swap-requests/${requestId}/${decision}`, { method: "POST", token })

/** Staff only — an owner has no staff row to clock against. */
export const clockIn = (shopId: string, token: string) =>
  api<AttendanceRecord>(`${shop(shopId)}/attendance/clock-in`, { method: "POST", token })
export const clockOut = (shopId: string, token: string) =>
  api<AttendanceRecord>(`${shop(shopId)}/attendance/clock-out`, { method: "POST", token })

/** Without manage_rota the API silently narrows this to the caller's own records. */
export const listAttendance = (shopId: string, from: Date, to: Date, token?: string) =>
  api<AttendanceRecord[]>(`${shop(shopId)}/attendance?${range(from, to)}`, { token })

export const compareAttendance = (shopId: string, from: Date, to: Date, token?: string) =>
  api<AttendanceComparison[]>(`${shop(shopId)}/attendance/comparison?${range(from, to)}`, { token })

export const getShift = (shopId: string, shiftId: string, token?: string) =>
  api<Shift>(`${shop(shopId)}/rota-shifts/${shiftId}`, { token })

// --- receipt scanning (AI reads a supplier receipt photo) ---------------------

export interface ParsedReceipt {
  supplierNameGuess: string | null
  lines: {
    rawText: string
    quantity: number | null
    unit: "pcs" | "g" | "kg" | "ml" | "L" | null
    /** The LINE total printed on the receipt, not a per-unit price. */
    unitCost: number | null
  }[]
}

/** 503 when the server has no AI key; 429 when the shop's daily/monthly scan limit is used up. */
export const scanReceipt = (
  shopId: string,
  input: { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" },
  token?: string
) => api<ParsedReceipt>(`${shop(shopId)}/receipt-scan`, { method: "POST", body: input, token })

/** Receipt wording the shop has matched to a stock item before, so it's pre-filled next time. */
export const listReceiptAliases = (shopId: string, token?: string) =>
  api<{ wording: string; inventoryItemId: string }[]>(`${shop(shopId)}/receipt-aliases`, { token })

export const saveReceiptAliases = (
  shopId: string,
  aliases: { wording: string; inventoryItemId: string }[],
  token?: string
) => api<{ saved: number }>(`${shop(shopId)}/receipt-aliases`, { method: "POST", body: { aliases }, token })

/** Same normalisation as the API, so remembered wording matches. */
export function normalizeReceiptWording(text: string) {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
}

// --- per-shop sales summary ----------------------------------------------------

export interface ShopDashboardSummary {
  days: number
  series: { date: string; revenue: number; expense: number; orderCount: number }[]
  totals: { revenue: number; expense: number; net: number; orderCount: number; averageOrder: number }
  topItems: { name: string; quantity: number }[]
}

export const getShopDashboardSummary = (shopId: string, days = 14, token?: string) =>
  api<ShopDashboardSummary>(`${shop(shopId)}/dashboard-summary?days=${days}`, { token })
