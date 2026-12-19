"use client"

import { Card, CardContent } from "@/components/ui/card"
import type { DashboardSummary } from "@/lib/api/types"
import { formatCalendarDate, formatMoney } from "@/lib/format"

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-2xl font-semibold tabular-nums">{value}</span>
      </CardContent>
    </Card>
  )
}

// Bars drawn to one scale: every bar's height is revenue / the period's max.
export function RevenueBars({ series }: { series: DashboardSummary["series"] }) {
  const max = Math.max(...series.map((d) => d.revenue))
  if (max <= 0) {
    return <p className="text-muted-foreground">No sales in this period yet.</p>
  }
  return (
    <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Daily revenue">
      {series.map((day) => (
        <div key={day.date} className="flex flex-1 flex-col items-center justify-end gap-1">
          <div
            className="w-full rounded-t-md bg-primary"
            style={{ height: `${Math.max((day.revenue / max) * 100, day.revenue > 0 ? 2 : 0)}%` }}
            title={`${formatCalendarDate(day.date)}: ${formatMoney(day.revenue)}`}
          />
        </div>
      ))}
    </div>
  )
}
