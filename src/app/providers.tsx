"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"

import { SessionProvider } from "@/components/auth/session-provider"
import { Toaster } from "@/components/ui/sonner"
import { isApiError } from "@/lib/api/errors"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // The API rate-limits at 300 requests / 15 min per IP — be gentle.
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              // Never retry a client error (4xx) — it won't change on retry.
              if (isApiError(error) && error.status >= 400 && error.status < 500) return false
              return failureCount < 2
            },
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>{children}</SessionProvider>
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  )
}
