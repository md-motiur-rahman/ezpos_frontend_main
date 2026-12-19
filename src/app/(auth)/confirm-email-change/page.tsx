"use client"

import { Suspense } from "react"

import { TokenAction } from "@/components/auth/token-action"
import { confirmEmailChange } from "@/lib/api/endpoints/auth"

export default function ConfirmEmailChangePage() {
  return (
    <Suspense>
      <TokenAction
        action={confirmEmailChange}
        successTitle="Email address updated"
        successDescription={(result) => {
          const email = (result as { email?: string } | undefined)?.email
          return email ? `You'll now sign in with ${email}.` : "You'll now sign in with your new email."
        }}
        failureTitle="This link didn't work"
        successLink={{ href: "/", label: "Continue" }}
      />
    </Suspense>
  )
}
