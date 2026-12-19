"use client"

import type { FieldError as RHFFieldError } from "react-hook-form"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"

/** Label + control + description + error, wired for accessibility. */
export function FormRow({
  id,
  label,
  description,
  error,
  children,
}: {
  id: string
  label: string
  description?: React.ReactNode
  error?: RHFFieldError
  children: React.ReactNode
}) {
  return (
    <Field data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
      {description && !error && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[error]} />
    </Field>
  )
}

/** The one place a submit failure is shown, above the form's buttons. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}
