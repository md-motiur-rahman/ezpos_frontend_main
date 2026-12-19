"use client"

import { AlertTriangle, Inbox, Loader2, Lock, SearchX } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { friendlyError, isApiError } from "@/lib/api/errors"

// --- Page header ----------------------------------------------------------

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

// --- States every list screen needs ---------------------------------------

export function FullPageSpinner() {
  return (
    <div className="flex flex-1 items-center justify-center py-24" role="status" aria-label="Loading">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  )
}

export function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  )
}

function StateBox({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
      <div className="text-muted-foreground">{icon}</div>
      <div className="flex flex-col gap-1">
        <p className="font-medium">{title}</p>
        {description && <p className="max-w-md text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState(props: { title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return <StateBox icon={<Inbox className="size-8" />} {...props} />
}

/** Renders the right non-happy state for any query error: 403, 404, or generic. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (isApiError(error, 403)) {
    return (
      <StateBox
        icon={<Lock className="size-8" />}
        title="You don't have access to this"
        description="Ask the business owner if you need it."
      />
    )
  }
  if (isApiError(error, 404)) {
    return (
      <StateBox
        icon={<SearchX className="size-8" />}
        title="Not found"
        description="It may not exist, or you may not have access to it."
      />
    )
  }
  return (
    <StateBox
      icon={<AlertTriangle className="size-8" />}
      title="Couldn't load this"
      description={friendlyError(error)}
      action={
        onRetry && (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  )
}

// --- Confirmation for actions with no undo --------------------------------

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  requireText,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  confirmLabel: string
  destructive?: boolean
  /** If set, the person must type this exact text before confirming. */
  requireText?: string
  onConfirm: () => Promise<unknown> | unknown
}) {
  const [typed, setTyped] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Callers usually clear the thing being confirmed the moment the dialog
  // closes, which would flip the text mid fade-out ("Deactivate undefined?").
  // Snapshot the content when the dialog opens and show that while it closes.
  const live = { title, description, confirmLabel, requireText }
  const [wasOpen, setWasOpen] = useState(open)
  const [snapshot, setSnapshot] = useState(live)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSnapshot(live)
  }
  const shown = open ? live : snapshot
  const blocked = shown.requireText !== undefined && typed.trim() !== shown.requireText

  async function handleConfirm() {
    setPending(true)
    setError(null)
    try {
      await onConfirm()
      onOpenChange(false)
      setTyped("")
    } catch (err) {
      // Stay open and say why, so the person can retry or cancel.
      setError(friendlyError(err, "billing"))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          onOpenChange(next)
          if (!next) {
            setTyped("")
            setError(null)
          }
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shown.title}</DialogTitle>
          <DialogDescription render={<div />}>{shown.description}</DialogDescription>
        </DialogHeader>
        {shown.requireText !== undefined && (
          <div className="flex flex-col gap-2">
            <label htmlFor="confirm-text" className="text-sm">
              Type <span className="font-medium">{shown.requireText}</span> to confirm
            </label>
            <Input
              id="confirm-text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={pending || blocked}
          >
            {pending && <Loader2 className="animate-spin" />}
            {shown.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- A labelled dropdown that shows the option label, not the raw value ---

export function SelectField<T extends string>({
  id,
  value,
  onChange,
  options,
  placeholder = "Choose…",
  disabled,
}: {
  id?: string
  value: T | "" | null | undefined
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <Select
      items={options}
      value={value || null}
      onValueChange={(next) => {
        if (next) onChange(next as T)
      }}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function Spinner() {
  return <Loader2 className="animate-spin" />
}
