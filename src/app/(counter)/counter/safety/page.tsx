"use client"

import { SafetyScreen } from "@/components/back-office/safety-screen"
import { CounterPage } from "@/components/counter/counter-page"

export default function CounterSafetyPage() {
  return (
    <CounterPage title="Food safety" needs="perform_health_safety">
      <SafetyScreen />
    </CounterPage>
  )
}
