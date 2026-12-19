import { api, setAccessToken } from "../client"
import type { Me } from "../types"

export async function login(input: { email: string; password: string }) {
  const result = await api<{ accessToken: string; user: { id: string; email: string } }>(
    "/api/auth/login",
    { method: "POST", body: input, auth: false }
  )
  setAccessToken(result.accessToken)
  return result
}

export async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST", auth: false })
  } finally {
    setAccessToken(null)
  }
}

export const register = (input: { email: string; password: string; fullName: string }) =>
  api<{ message: string; user: { id: string; email: string; fullName: string } }>(
    "/api/auth/register",
    { method: "POST", body: input, auth: false }
  )

export const verifyEmail = (token: string) =>
  api<{ message: string }>("/api/auth/verify-email", { method: "POST", body: { token }, auth: false })

export const resendVerification = (email: string) =>
  api<{ message: string }>("/api/auth/resend-verification", {
    method: "POST",
    body: { email },
    auth: false,
  })

export const forgotPassword = (email: string) =>
  api<{ message: string }>("/api/auth/forgot-password", { method: "POST", body: { email }, auth: false })

export const resetPassword = (input: { token: string; newPassword: string }) =>
  api<{ message: string }>("/api/auth/reset-password", { method: "POST", body: input, auth: false })

export const confirmEmailChange = (token: string) =>
  api<{ message: string; email: string }>("/api/auth/confirm-email-change", {
    method: "POST",
    body: { token },
    auth: false,
  })

export const getMe = () => api<Me>("/api/me")

export const updateMe = (input: { fullName: string }) =>
  api<Me>("/api/me", { method: "PATCH", body: input })

export const changePassword = (input: { currentPassword: string; newPassword: string }) =>
  api<{ message: string }>("/api/me/change-password", { method: "POST", body: input })

export const changeEmail = (input: { currentPassword: string; newEmail: string }) =>
  api<Me>("/api/me/change-email", { method: "POST", body: input })
