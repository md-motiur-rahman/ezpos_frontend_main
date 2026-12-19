"use client";

import { useState } from "react";

import { SelectField, Spinner } from "@/components/common";
import { FormError } from "@/components/forms";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { friendlyError } from "@/lib/api/errors";

// One small, consistent form dialog for every menu entity (category, item,
// size, extra group, option, ingredient). Values are strings while editing;
// numbers are validated here and converted by the caller.

export type FieldKind =
  "text" | "textarea" | "money" | "delta" | "int" | "quantity" | "amount" | "select";

export interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  description?: string;
  options?: { value: string; label: string }[];
  min?: number;
}

type Values = Record<string, string>;

function validate(fields: FieldDef[], values: Values) {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const raw = (values[f.name] ?? "").trim();
    if (!raw) {
      if (f.required) errors[f.name] = `${f.label} is required`;
      continue;
    }
    const n = Number(raw);
    // Pattern checks on the text, not float maths (0.29 * 100 !== 29 in JS).
    if (f.kind === "money" && (!/^\d+(\.\d{1,2})?$/.test(raw) || n <= 0))
      errors[f.name] = "Enter a price above £0, like 4.50";
    if (f.kind === "delta" && !/^-?\d+(\.\d{1,2})?$/.test(raw))
      errors[f.name] = "Enter an amount like 0.50 or -0.30";
    if (f.kind === "quantity" && (!Number.isFinite(n) || n <= 0))
      errors[f.name] = "Enter a quantity above 0";
    if (f.kind === "amount" && (!Number.isFinite(n) || n < 0))
      errors[f.name] = "Enter 0 or more";
    if (f.kind === "int" && (!Number.isInteger(n) || n < (f.min ?? 0)))
      errors[f.name] =
        `Enter a whole number${f.min !== undefined ? ` of at least ${f.min}` : ""}`;
  }
  return errors;
}

interface EntityDialogProps {
  open: boolean;
  title: string;
  description?: string;
  fields: FieldDef[];
  initial: Values;
  submitLabel: string;
  /** Extra controlled content (e.g. the allergen picker), rendered after the fields. */
  extra?: React.ReactNode;
  /** Rules spanning several fields; return an error per field name. */
  crossCheck?: (values: Values) => Record<string, string>;
  onClose: () => void;
  onSubmit: (values: Values) => Promise<unknown>;
}

export function EntityDialog(props: EntityDialogProps) {
  const [pending, setPending] = useState(false);
  // Keep the heading stable while the dialog fades out (callers reset what's
  // being edited the moment it closes).
  const live = { title: props.title, description: props.description };
  const [wasOpen, setWasOpen] = useState(props.open);
  const [snapshot, setSnapshot] = useState(live);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setSnapshot(live);
  }
  const shown = props.open ? live : snapshot;
  return (
    <Dialog
      open={props.open}
      onOpenChange={(next) => !next && !pending && props.onClose()}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{shown.title}</DialogTitle>
          {shown.description && (
            <DialogDescription>{shown.description}</DialogDescription>
          )}
        </DialogHeader>
        {/* Mounted only while open, so every opening starts from `initial`. */}
        <EntityForm {...props} onPendingChange={setPending} />
      </DialogContent>
    </Dialog>
  );
}

function EntityForm({
  fields,
  initial,
  submitLabel,
  extra,
  crossCheck,
  onClose,
  onSubmit,
  onPendingChange,
}: EntityDialogProps & { onPendingChange: (pending: boolean) => void }) {
  // Prices always show two decimals ("4.50", not "4.5").
  const [values, setValues] = useState<Values>(() => {
    const out = { ...initial };
    for (const f of fields) {
      const raw = out[f.name];
      if ((f.kind === "money" || f.kind === "delta") && raw && Number.isFinite(Number(raw))) {
        out[f.name] = Number(raw).toFixed(2);
      }
    }
    return out;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pending, setPendingState] = useState(false);
  const setPending = (p: boolean) => {
    setPendingState(p);
    onPendingChange(p);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = {
      ...validate(fields, values),
      ...(crossCheck?.(values) ?? {}),
    };
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setPending(true);
    setSubmitError(null);
    try {
      await onSubmit(values);
      setPending(false);
      onClose();
    } catch (err) {
      setSubmitError(friendlyError(err));
      setPending(false);
    }
  }

  const set = (name: string, value: string) =>
    setValues((v) => ({ ...v, [name]: value }));

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {fields.map((f) => {
        const id = `entity-${f.name}`;
        const error = errors[f.name];
        return (
          <Field key={f.name} data-invalid={!!error || undefined}>
            <FieldLabel htmlFor={id}>
              {f.label}
              {!f.required && f.kind !== "select" && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  (optional)
                </span>
              )}
            </FieldLabel>
            {f.kind === "select" ? (
              <SelectField
                id={id}
                value={values[f.name]}
                onChange={(v) => set(f.name, v)}
                options={f.options ?? []}
              />
            ) : f.kind === "textarea" ? (
              <textarea
                id={id}
                rows={3}
                value={values[f.name] ?? ""}
                onChange={(e) => set(f.name, e.target.value)}
                className="min-h-20 rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
              />
            ) : (
              <div className="relative">
                {(f.kind === "money" || f.kind === "delta") && (
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">
                    £
                  </span>
                )}
                <Input
                  id={id}
                  value={values[f.name] ?? ""}
                  onChange={(e) => set(f.name, e.target.value)}
                  inputMode={
                    f.kind === "text"
                      ? undefined
                      : f.kind === "int"
                        ? "numeric"
                        : "decimal"
                  }
                  className={
                    f.kind === "money" || f.kind === "delta"
                      ? "pl-7"
                      : undefined
                  }
                  autoComplete="off"
                />
              </div>
            )}
            {f.description && !error && (
              <FieldDescription>{f.description}</FieldDescription>
            )}
            {error && <FieldError>{error}</FieldError>}
          </Field>
        );
      })}
      {extra}
      <FormError message={submitError} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Spinner />}
        {submitLabel}
      </Button>
    </form>
  );
}
