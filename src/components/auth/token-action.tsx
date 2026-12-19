"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { FullPageSpinner } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { friendlyError } from "@/lib/api/errors"

/**
 * Landing page for an emailed one-time link (verify email, confirm email
 * change). Calls the API exactly once — the token is single-use, so React's
 * development double-run of effects must not fire it twice.
 */
export function TokenAction({
  action,
  successTitle,
  successDescription,
  failureTitle,
  successLink,
}: {
  action: (token: string) => Promise<unknown>
  successTitle: string
  successDescription: (result: unknown) => React.ReactNode
  failureTitle: string
  successLink: { href: string; label: string }
}) {
  const params = useSearchParams()
  const token = params.get("token")
  const started = useRef(false)
  const [state, setState] = useState<
    { kind: "pending" } | { kind: "done"; result: unknown } | { kind: "failed"; message: string }
  >(token ? { kind: "pending" } : { kind: "failed", message: "This link is missing its token." })

  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    action(token)
      .then((result) => setState({ kind: "done", result }))
      .catch((err) => setState({ kind: "failed", message: friendlyError(err) }))
  }, [token, action])

  if (state.kind === "pending") return <FullPageSpinner />

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{state.kind === "done" ? successTitle : failureTitle}</CardTitle>
        <CardDescription>
          {state.kind === "done" ? successDescription(state.result) : state.message}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button className="w-full" render={<Link href={successLink.href} />} nativeButton={false}>
          {successLink.label}
        </Button>
      </CardContent>
    </Card>
  )
}
