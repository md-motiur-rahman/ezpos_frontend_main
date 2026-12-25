"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Store } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { RedirectIfAuthenticated } from "@/components/auth/guards"
import { useSession } from "@/components/auth/session-provider"
import { Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { friendlyError, isApiError } from "@/lib/api/errors"

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
})
type Values = z.infer<typeof schema>

function LoginForm() {
  const { signIn } = useSession()
  const router = useRouter()
  const params = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: Values) {
    setError(null)
    setUnverifiedEmail(null)
    try {
      await signIn(values.email, values.password)
      const next = params.get("next")
      // Only follow same-site paths. Browsers read "\" as "/" and drop tabs and
      // newlines, so any of those could turn a path into another site's address.
      router.replace(next && /^\/(?!\/)[^\\\t\r\n]*$/.test(next) ? next : "/")
    } catch (err) {
      if (isApiError(err, 403)) setUnverifiedEmail(values.email)
      // On this form a 401 means the details were wrong, not an ended session.
      setError(isApiError(err, 401) ? "Wrong email or password." : friendlyError(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>For business owners. Staff sign in on the shop&apos;s till.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
          <FormRow id="email" label="Email" error={errors.email}>
            <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
          </FormRow>
          <FormRow id="password" label="Password" error={errors.password}>
            <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
          </FormRow>
          <FormError message={error} />
          {unverifiedEmail && (
            <p className="text-sm text-muted-foreground">
              Didn&apos;t get the email?{" "}
              <Link
                className="font-medium text-foreground underline underline-offset-4"
                href={`/check-email?email=${encodeURIComponent(unverifiedEmail)}`}
              >
                Send it again
              </Link>
            </p>
          )}
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting && <Spinner />}
            Sign in
          </Button>
          <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground sm:flex-row sm:justify-between">
            <Link className="underline underline-offset-4" href="/forgot-password">
              Forgot password?
            </Link>
            <span>
              New to EzPOS?{" "}
              <Link className="font-medium text-foreground underline underline-offset-4" href="/register">
                Create an account
              </Link>
            </span>
          </div>
          <div className="flex flex-col gap-2 border-t pt-4">
            <p className="text-center text-sm text-muted-foreground">Staff use their ID and PIN at the counter.</p>
            <Button variant="outline" size="lg" nativeButton={false} render={<Link href="/counter" />}>
              <Store /> Go to the counter
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export default function LoginPage() {
  return (
    <RedirectIfAuthenticated>
      <Suspense>
        <LoginForm />
      </Suspense>
    </RedirectIfAuthenticated>
  )
}
