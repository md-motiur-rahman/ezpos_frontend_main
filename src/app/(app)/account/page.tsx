"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { useSession } from "@/components/auth/session-provider"
import { PageHeader, Spinner } from "@/components/common"
import { FormError, FormRow } from "@/components/forms"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { changeEmail, changePassword, updateMe } from "@/lib/api/endpoints/auth"
import { friendlyError } from "@/lib/api/errors"

function NameForm() {
  const { user, refreshUser } = useSession()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<{ fullName: string }>({
    resolver: zodResolver(z.object({ fullName: z.string().trim().min(1, "Enter your name") })),
    defaultValues: { fullName: user?.fullName ?? "" },
  })
  const { errors, isSubmitting, isDirty } = form.formState

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit(async (values) => {
        setError(null)
        try {
          await updateMe(values)
          await refreshUser()
          form.reset(values)
          toast.success("Name updated")
        } catch (err) {
          setError(friendlyError(err))
        }
      })}
    >
      <FormRow id="fullName" label="Your name" error={errors.fullName}>
        <Input id="fullName" autoComplete="name" {...form.register("fullName")} />
      </FormRow>
      <FormError message={error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting && <Spinner />}
          Save
        </Button>
      </div>
    </form>
  )
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(10, "Use at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: "Passwords don't match", path: ["confirmPassword"] })

function PasswordForm() {
  const [error, setError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  })
  const { errors, isSubmitting } = form.formState

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit(async (values) => {
        setError(null)
        try {
          await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
          form.reset()
          toast.success("Password changed")
        } catch (err) {
          setError(friendlyError(err))
        }
      })}
    >
      <FormRow id="currentPassword" label="Current password" error={errors.currentPassword}>
        <Input id="currentPassword" type="password" autoComplete="current-password" {...form.register("currentPassword")} />
      </FormRow>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow id="newPassword" label="New password" error={errors.newPassword}>
          <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} />
        </FormRow>
        <FormRow id="confirmPassword" label="Confirm new password" error={errors.confirmPassword}>
          <Input id="confirmPassword" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
        </FormRow>
      </div>
      <FormError message={error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          Change password
        </Button>
      </div>
    </form>
  )
}

const emailSchema = z.object({
  newEmail: z.string().trim().email("Enter a valid email address"),
  currentPassword: z.string().min(1, "Enter your current password"),
})

function EmailForm() {
  const { user, refreshUser } = useSession()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { newEmail: "", currentPassword: "" },
  })
  const { errors, isSubmitting } = form.formState

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={form.handleSubmit(async (values) => {
        setError(null)
        try {
          await changeEmail(values)
          await refreshUser()
          form.reset()
          toast.success("Check your new inbox to confirm the change")
        } catch (err) {
          setError(friendlyError(err))
        }
      })}
    >
      {user?.pendingEmail && (
        <Alert>
          <AlertDescription>
            Waiting for you to confirm <span className="font-medium">{user.pendingEmail}</span> — check that inbox.
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow id="newEmail" label="New email" error={errors.newEmail}>
          <Input id="newEmail" type="email" autoComplete="email" {...form.register("newEmail")} />
        </FormRow>
        <FormRow id="emailCurrentPassword" label="Current password" error={errors.currentPassword}>
          <Input
            id="emailCurrentPassword"
            type="password"
            autoComplete="current-password"
            {...form.register("currentPassword")}
          />
        </FormRow>
      </div>
      <FormError message={error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          Change email
        </Button>
      </div>
    </form>
  )
}

export default function AccountPage() {
  const { user } = useSession()
  return (
    <>
      <PageHeader title="Your account" description={user?.email} />
      <Card>
        <CardHeader>
          <CardTitle>Name</CardTitle>
        </CardHeader>
        <CardContent>
          <NameForm />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Email address</CardTitle>
          <CardDescription>We&apos;ll send a confirmation link to the new address.</CardDescription>
        </CardHeader>
        <CardContent>
          <EmailForm />
        </CardContent>
      </Card>
    </>
  )
}
