"use client"

import { Suspense } from "react"

import { TokenAction } from "@/components/auth/token-action"
import { verifyEmail } from "@/lib/api/endpoints/auth"

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <TokenAction
        action={verifyEmail}
        successTitle="Email verified"
        successDescription={() => "Your account is active. Sign in to set up your business."}
        failureTitle="This link didn't work"
        successLink={{ href: "/login", label: "Go to sign in" }}
      />
    </Suspense>
  )
}
