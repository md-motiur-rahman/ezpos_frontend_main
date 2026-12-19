import { ApiError } from "./client"

// Turns any thrown error into something safe to show a person. Branches on
// the status code, never on matching message text. Business-rule messages
// from the API ("A single-shop business can only have one shop") are already
// written for people, so they pass through; raw schema-validation strings
// ("Invalid request body - items.0.quantity: …") never do.

export type ErrorContext = "default" | "billing" | "payment"

export function friendlyError(error: unknown, context: ErrorContext = "default"): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again."

  const { status, serverMessage } = error
  switch (status) {
    case 0:
      return "Can't reach the EzPOS server. Check your connection and try again."
    case 400:
      return serverMessage.startsWith("Invalid request")
        ? "Some details aren't right. Check the highlighted fields."
        : serverMessage
    case 401:
      return "Your session has ended. Please sign in again."
    case 402:
      // 402 means two different things depending on the route.
      if (context === "payment") return "The card was declined."
      return serverMessage || "Billing needs attention before you can do this."
    case 403:
      return serverMessage.includes("verify your email")
        ? serverMessage
        : "You don't have permission to do that."
    case 404:
      return "Not found, or you don't have access to it."
    case 409:
      return serverMessage
    case 429:
      return "Too many attempts. Please wait a moment and try again."
    default:
      return "Something went wrong on the server. Please try again."
  }
}

export function isApiError(error: unknown, status?: number): error is ApiError {
  return error instanceof ApiError && (status === undefined || error.status === status)
}
