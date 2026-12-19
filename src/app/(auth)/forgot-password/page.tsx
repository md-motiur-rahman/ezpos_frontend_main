"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { forgotPassword } from "@/lib/api/endpoints/auth"
import { friendlyError } from "@/lib/api/errors"

const schema = z.object({ email: z.string().trim().email("Enter a valid email address") })
type Values = z.infer<typeof schema>

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "" } })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: Values) {
    setError(null)
    try {
      await forgotPassword(values.email)
      setSent(true)
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>
          {sent
            ? "If an account exists for that email, a reset link is on its way. It works for one hour."
            : "Enter your account email and we'll send you a reset link."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sent ? (
          <Button className="w-full" render={<Link href="/login" />} nativeButton={false}>
            Back to sign in
          </Button>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
            <FormRow id="email" label="Email" error={errors.email}>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
            </FormRow>
            <FormError message={error} />
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting && <Spinner />}
              Send reset link
            </Button>
            <Link className="text-center text-sm text-muted-foreground underline underline-offset-4" href="/login">
              Back to sign in
            </Link>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
