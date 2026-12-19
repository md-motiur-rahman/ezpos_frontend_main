import { api } from "../client"
import type {
  EffectivePermissions,
  KdsOrder,
  Order,
  OrderItemStatus,
  OrderSummary,
  OrderType,
  ReceiptInfo,
  ResolvedMenuItem,
  ShopMenuCategory,
  StaffSession,
} from "../types"

// Everything the counter tablet calls. Each function takes the staff
// session token explicitly — it never shares the owner's token slot.

// --- staff sign-in ---------------------------------------------------------

export const staffLogin = (staffIdCode: string, pin: string) =>
  api<StaffSession>("/api/staff-auth/login", { method: "POST", body: { staffIdCode, pin }, auth: false })

export const staffLogout = (sessionToken: string) =>
  api("/api/staff-auth/logout", { method: "POST", body: { sessionToken }, auth: false })

export const changeOwnPin = (token: string, currentPin: string, newPin: string) =>
  api<{ message: string }>("/api/staff-auth/change-pin", {
    method: "POST",
    body: { currentPin, newPin },
    token,
  })

export const getOwnPermissions = (token: string, staffId: string) =>
  api<EffectivePermissions>(`/api/staff-permissions/${staffId}`, { token })

// --- menu ------------------------------------------------------------------

export const getTillMenu = (token: string | undefined, shopId: string) =>
  api<ResolvedMenuItem[]>(`/api/shops/${shopId}/menu`, { token })

export const getTillCategories = (token: string | undefined, shopId: string) =>
  api<ShopMenuCategory[]>(`/api/shops/${shopId}/menu/categories`, { token })

export const getReceiptInfo = (token: string | undefined, shopId: string) =>
  api<ReceiptInfo>(`/api/shops/${shopId}/receipt-info`, { token })

// --- orders ----------------------------------------------------------------

export interface OrderLineInput {
  menuItemId?: string
  shopMenuItemId?: string
  variantId?: string
  modifierOptionIds?: string[]
  quantity: number
}

const orders = (shopId: string) => `/api/shops/${shopId}/orders`

export const createOrder = (
  token: string | undefined,
  shopId: string,
  input: { type: OrderType; tableNumber?: string; customerName?: string; items: OrderLineInput[] }
) => api<Order>(orders(shopId), { method: "POST", body: input, token })

export const listOrders = (token: string | undefined, shopId: string) => api<OrderSummary[]>(orders(shopId), { token })

export const getOrder = (token: string | undefined, shopId: string, orderId: string) =>
  api<Order>(`${orders(shopId)}/${orderId}`, { token })

export const addOrderItems = (token: string | undefined, shopId: string, orderId: string, items: OrderLineInput[]) =>
  api<Order>(`${orders(shopId)}/${orderId}/items`, { method: "POST", body: { items }, token })

export type DiscountInput =
  | { discountType: "percentage" | "fixed"; discountValue: number; reason?: string }
  | { discountType: null; discountValue: null }

export const setOrderDiscount = (token: string | undefined, shopId: string, orderId: string, input: DiscountInput) =>
  api<Order>(`${orders(shopId)}/${orderId}/discount`, { method: "PATCH", body: input, token })

export const setLineDiscount = (
  token: string | undefined,
  shopId: string,
  orderId: string,
  orderItemId: string,
  input: DiscountInput
) => api<Order>(`${orders(shopId)}/${orderId}/items/${orderItemId}/discount`, { method: "PATCH", body: input, token })

export const cancelOrder = (
  token: string | undefined,
  shopId: string,
  orderId: string,
  input: { wasPrepped: boolean; reason?: string }
) => api<Order>(`${orders(shopId)}/${orderId}/cancel`, { method: "POST", body: input, token })

export const voidLine = (
  token: string | undefined,
  shopId: string,
  orderId: string,
  orderItemId: string,
  input: { wasPrepped: boolean; reason?: string }
) => api<Order>(`${orders(shopId)}/${orderId}/items/${orderItemId}/void`, { method: "POST", body: input, token })

export type PaymentInput = { method: "cash"; amountTendered: number } | { method: "card"; amount: number }

export const recordPayment = (token: string | undefined, shopId: string, orderId: string, input: PaymentInput) =>
  api<Order>(`${orders(shopId)}/${orderId}/payments`, { method: "POST", body: input, token })

export const refundPayment = (
  token: string | undefined,
  shopId: string,
  orderId: string,
  paymentId: string,
  input: { amount: number; reason?: string }
) => api<Order>(`${orders(shopId)}/${orderId}/payments/${paymentId}/refund`, { method: "POST", body: input, token })

// --- kitchen ---------------------------------------------------------------

export const listKitchenOrders = (token: string | undefined, shopId: string) =>
  api<KdsOrder[]>(`/api/shops/${shopId}/kds/orders`, { token })

export const setItemStatus = (
  token: string | undefined,
  shopId: string,
  orderId: string,
  orderItemId: string,
  status: OrderItemStatus
) =>
  api<KdsOrder>(`${orders(shopId)}/${orderId}/items/${orderItemId}/status`, {
    method: "PATCH",
    body: { status },
    token,
  })

/** A 15-second single-use ticket — how a browser authenticates the KDS socket. */
export const mintKitchenTicket = (token: string | undefined, shopId: string) =>
  api<{ ticket: string; expiresInMs: number }>(`/api/shops/${shopId}/kds/ticket`, { method: "POST", token })

/** The kitchen log: every order in a window (≤ 31 days), money stripped, newest first, max 100. */
export const listKitchenHistory = (token: string | undefined, shopId: string, from: Date, to: Date) =>
  api<{ orders: KdsOrder[]; truncated: boolean }>(
    `/api/shops/${shopId}/kds/history?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
    { token }
  )

// --- offline sync ------------------------------------------------------------

/** One line exactly as it was charged on the till while offline. */
export interface OfflineOrderLine {
  menuItemId?: string
  shopMenuItemId?: string
  variantId?: string
  quantity: number
  /** Size price (or the item's price) without extras — extras travel separately. */
  unitPrice: number
  modifiers?: { modifierOptionId: string; priceDelta: number }[]
}

export interface OfflineOrderInput {
  /** The till's own id for this sale — a retry with the same id can never make a second order. */
  clientOrderId: string
  occurredAt: string
  type: OrderType
  tableNumber?: string
  customerName?: string
  items: OfflineOrderLine[]
  payment: PaymentInput
}

/** 201 = synced now, 200 = this exact sale was already synced, 409 = same id, different sale. */
export const syncOfflineOrder = (token: string | undefined, shopId: string, input: OfflineOrderInput) =>
  api<Order>(`/api/shops/${shopId}/orders/sync`, { method: "POST", body: input, token })
