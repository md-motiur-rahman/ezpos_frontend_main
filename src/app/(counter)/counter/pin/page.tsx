"use client"

import { Check } from "lucide-react"
import { useState } from "react"

import { CodeDots, Keypad } from "@/components/counter/keypad"
import { CounterPage } from "@/components/counter/counter-page"
import { useCounter } from "@/components/counter/staff-session"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { changeOwnPin } from "@/lib/api/endpoints/counter"
import { friendlyError, isApiError } from "@/lib/api/errors"

const LENGTH = 8
type Step = "current" | "new" | "confirm" | "done"

const PROMPTS: Record<Exclude<Step, "done">, string> = {
  current: "Enter your current PIN",
  new: "Choose a new 8-digit PIN",
  confirm: "Enter the new PIN again",
}

function ChangePin() {
  const { session } = useCounter()
  const [step, setStep] = useState<Step>("current")
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [value, setValue] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function restart(message: string | null) {
    setStep("current")
    setCurrent("")
    setNext("")
    setValue("")
    setError(message)
  }

  async function submit(currentPin: string, newPin: string) {
    setPending(true)
    try {
      // Called directly, not through run(): a wrong current PIN is a 401 here,
      // and run() treats any 401 as the session having ended.
      await changeOwnPin(session!.sessionToken, currentPin, newPin)
      setStep("done")
    } catch (err) {
      restart(
        isApiError(err, 401)
          ? "Your current PIN wasn't right. Start again."
          : isApiError(err, 400)
            ? "The new PIN must be different from your current one."
            : friendlyError(err)
      )
    } finally {
      setPending(false)
    }
  }

  function onDigit(d: string) {
    if (pending || value.length >= LENGTH || step === "done") return
    const full = value + d
    setValue(full)
    setError(null)
    if (full.length < LENGTH) return
    if (step === "current") {
      setCurrent(full)
      setStep("new")
      setValue("")
    } else if (step === "new") {
      setNext(full)
      setStep("confirm")
      setValue("")
    } else if (full !== next) {
      setStep("new")
      setNext("")
      setValue("")
      setError("The two new PINs didn't match. Choose it again.")
    } else {
      void submit(current, full)
    }
  }

  if (step === "done") {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 py-8 text-center">
        <Check className="size-10" />
        <p className="text-lg font-semibold">Your PIN is changed</p>
        <p className="text-muted-foreground">Use the new one next time you sign in.</p>
        <Button variant="outline" onClick={() => restart(null)}>
          Done
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-4">
      <p className="text-center text-lg font-semibold">{PROMPTS[step]}</p>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex h-12 items-center justify-center">
        <CodeDots length={LENGTH} filled={value.length} masked />
      </div>
      <Keypad
        onDigit={onDigit}
        onBackspace={() => setValue((v) => v.slice(0, -1))}
        disabled={pending}
        leftKey={step !== "current" ? { label: "Restart", onPress: () => restart(null) } : undefined}
      />
    </div>
  )
}

export default function CounterPinPage() {
  return (
    <CounterPage title="Change my PIN">
      <ChangePin />
    </CounterPage>
  )
}
