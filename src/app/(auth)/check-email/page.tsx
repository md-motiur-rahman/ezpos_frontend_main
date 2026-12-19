"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"

import { Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { resendVerification } from "@/lib/api/endpoints/auth"
import { friendlyError } from "@/lib/api/errors"

function CheckEmail() {
  const params = useSearchParams()
  const email = params.get("email") ?? ""
  const isNew = params.get("new") === "1"
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState<string | null>(null)

  async function resend() {
    setError(null)
    setState("sending")
    try {
      await resendVerification(email)
      setState("sent")
    } catch (err) {
      setError(friendlyError(err))
      setState("idle")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{isNew ? "Account created" : "Verify your email"}</CardTitle>
        <CardDescription>
          We sent a verification link to <span className="font-medium text-foreground">{email || "your email"}</span>.
          Open it to activate your account, then sign in.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <FormError message={error} />
        {state === "sent" && (
          <p className="text-sm text-muted-foreground">If that account is still unverified, a new link is on its way.</p>
        )}
        {email && (
          <Button variant="outline" onClick={resend} disabled={state === "sending"}>
            {state === "sending" && <Spinner />}
            Send the link again
          </Button>
        )}
        <Button render={<Link href="/login" />} nativeButton={false}>
          Go to sign in
        </Button>
      </CardContent>
    </Card>
  )
}

export default function CheckEmailPage() {
  return (
    <Suspense>
      <CheckEmail />
    </Suspense>
  )
}
