"use client"

import { RotaScreen } from "@/components/back-office/rota-screen"
import { CounterPage } from "@/components/counter/counter-page"

export default function CounterRotaPage() {
  return (
    <CounterPage title="Rota">
      <RotaScreen />
    </CounterPage>
  )
}
