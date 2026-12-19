"use client"

import { Loader2 } from "lucide-react"
import { useEffect, useEffectEvent, useState } from "react"

import { CodeDots, Keypad } from "@/components/counter/keypad"
import { useCounter } from "@/components/counter/staff-session"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { friendlyError, isApiError } from "@/lib/api/errors"

const CODE_LENGTH = 8

/**
 * Staff sign-in on the counter tablet: staff ID, then PIN, both 8 digits.
 * The API works out the shop from the pair — no owner sign-in needed.
 * A failed attempt is never retried automatically (10 tries per 15 minutes).
 */
export function PinLogin() {
  const { signIn, endedReason } = useCounter()
  const [step, setStep] = useState<"id" | "pin">("id")
  const [staffId, setStaffId] = useState("")
  const [pin, setPin] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const value = step === "id" ? staffId : pin
  const setValue = step === "id" ? setStaffId : setPin

  async function submit(fullPin: string) {
    setPending(true)
    setError(null)
    try {
      await signIn(staffId, fullPin)
    } catch (err) {
      setPin("")
      if (isApiError(err, 401)) setError("That staff ID and PIN don't match. Try again.")
      else setError(friendlyError(err))
      if (isApiError(err, 401) || isApiError(err, 429)) setStep("pin")
    } finally {
      setPending(false)
    }
  }

  function onDigit(d: string) {
    if (pending || value.length >= CODE_LENGTH) return
    const next = value + d
    setValue(next)
    setError(null)
    if (next.length === CODE_LENGTH) {
      if (step === "id") setStep("pin")
      else void submit(next)
    }
  }

  // A physical keyboard works too (desktop, or a tablet with a keyboard).
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (/^\d$/.test(e.key)) onDigit(e.key)
    else if (e.key === "Backspace") setValue(value.slice(0, -1))
  })
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{step === "id" ? "Enter your staff ID" : "Enter your PIN"}</h1>
        <p className="text-muted-foreground">
          {step === "id" ? "The 8-digit ID your manager gave you." : `Staff ID ${staffId}`}
        </p>
      </div>

      {endedReason && !error && (
        <Alert>
          <AlertDescription>{endedReason}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex h-12 items-center justify-center">
        {pending ? (
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        ) : (
          <CodeDots length={CODE_LENGTH} filled={value.length} masked={step === "pin"} value={value} />
        )}
      </div>

      <Keypad
        onDigit={onDigit}
        onBackspace={() => setValue(value.slice(0, -1))}
        disabled={pending}
        leftKey={
          step === "pin"
            ? {
                label: "Back",
                onPress: () => {
                  setStep("id")
                  setPin("")
                  setError(null)
                },
                ariaLabel: "Change staff ID",
              }
            : undefined
        }
      />
    </div>
  )
}
