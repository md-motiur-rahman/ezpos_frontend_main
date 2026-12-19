"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { resetPassword } from "@/lib/api/endpoints/auth"
import { friendlyError } from "@/lib/api/errors"

const schema = z
  .object({
    newPassword: z.string().min(10, "Use at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
type Values = z.infer<typeof schema>

function ResetPasswordForm() {
  const token = useSearchParams().get("token")
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(token ? null : "This link is missing its token.")
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { newPassword: "", confirmPassword: "" } })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: Values) {
    if (!token) return
    setError(null)
    try {
      await resetPassword({ token, newPassword: values.newPassword })
      setDone(true)
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{done ? "Password changed" : "Choose a new password"}</CardTitle>
        {done && <CardDescription>You can now sign in with your new password.</CardDescription>}
      </CardHeader>
      <CardContent>
        {done ? (
          <Button className="w-full" render={<Link href="/login" />} nativeButton={false}>
            Go to sign in
          </Button>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
            <FormRow id="newPassword" label="New password" description="At least 10 characters." error={errors.newPassword}>
              <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} />
            </FormRow>
            <FormRow id="confirmPassword" label="Confirm new password" error={errors.confirmPassword}>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...form.register("confirmPassword")}
              />
            </FormRow>
            <FormError message={error} />
            <Button type="submit" size="lg" disabled={isSubmitting || !token}>
              {isSubmitting && <Spinner />}
              Save new password
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  )
}
