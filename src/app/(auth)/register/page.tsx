"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { RedirectIfAuthenticated } from "@/components/auth/guards"
import { Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { register as registerAccount } from "@/lib/api/endpoints/auth"
import { friendlyError } from "@/lib/api/errors"

const schema = z
  .object({
    fullName: z.string().trim().min(1, "Enter your name"),
    email: z.string().trim().email("Enter a valid email address"),
    password: z.string().min(10, "Use at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
type Values = z.infer<typeof schema>

function RegisterForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: Values) {
    setError(null)
    try {
      await registerAccount({ fullName: values.fullName, email: values.email, password: values.password })
      router.push(`/check-email?email=${encodeURIComponent(values.email)}&new=1`)
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>You&apos;ll set up your business and first shop next.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
          <FormRow id="fullName" label="Your name" error={errors.fullName}>
            <Input id="fullName" autoComplete="name" {...form.register("fullName")} />
          </FormRow>
          <FormRow id="email" label="Email" error={errors.email}>
            <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
          </FormRow>
          <FormRow id="password" label="Password" description="At least 10 characters." error={errors.password}>
            <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
          </FormRow>
          <FormRow id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...form.register("confirmPassword")}
            />
          </FormRow>
          <FormError message={error} />
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting && <Spinner />}
            Create account
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link className="font-medium text-foreground underline underline-offset-4" href="/login">
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}

export default function RegisterPage() {
  return (
    <RedirectIfAuthenticated>
      <RegisterForm />
    </RedirectIfAuthenticated>
  )
}
