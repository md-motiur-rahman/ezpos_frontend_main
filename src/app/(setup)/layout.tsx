"use client"

import { useRouter } from "next/navigation"

import { RequireAuth } from "@/components/auth/guards"
import { useSession } from "@/components/auth/session-provider"
import { Button } from "@/components/ui/button"

// Focused, full-width setup flow — no sidebar until the business exists.
export default function SetupLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <SetupFrame>{children}</SetupFrame>
    </RequireAuth>
  )
}

function SetupFrame({ children }: { children: React.ReactNode }) {
  const { signOut } = useSession()
  const router = useRouter()
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-16 items-center justify-between border-b px-4 md:px-8">
        <span className="text-xl font-semibold tracking-tight">EzPOS</span>
        <Button
          variant="ghost"
          onClick={async () => {
            await signOut()
            router.replace("/login")
          }}
        >
          Sign out
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 md:py-12">{children}</main>
    </div>
  )
}
