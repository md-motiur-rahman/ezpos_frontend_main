// Display formatting ONLY. Never compute money here — the API is the one
// definition of every total; this just renders what it returns.

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" })

export function formatMoney(amount: number | null | undefined) {
  if (amount === null || amount === undefined) return "—"
  return gbp.format(amount)
}

/** Modifier deltas: "+£0.30", "−£0.50", "No charge". */
export function formatDelta(amount: number) {
  if (amount === 0) return "No charge"
  return `${amount > 0 ? "+" : "−"}${gbp.format(Math.abs(amount))}`
}

/** Stripe invoice amounts arrive in minor units (pence). */
export function formatMinorUnits(amount: number, currency = "gbp") {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(
    amount / 100
  )
}

/** Real instants (createdAt, updatedAt, …) — safe to localise. */
export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "—"
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "—"
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(iso))
}

/**
 * Calendar dates (orderDate, expiresOn, dashboard series dates) are plain
 * "YYYY-MM-DD" strings, not instants. Never pass them through `new Date()` —
 * that shifts them a day for some time zones. Format the string directly.
 */
export function formatCalendarDate(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number)
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]
  return `${d} ${month} ${y}`
}

/** Stock quantities: up to 2 decimals, grouped, with the unit — "5,500 g". */
export function formatQuantity(amount: number, unit?: string) {
  const n = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 }).format(amount)
  return unit ? `${n} ${unit}` : n
}
