"use client"

import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeftRight, Check, ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { useShopApi } from "@/components/back-office/shop-api"
import { ConfirmDialog, EmptyState, ErrorState, LoadingRows, SelectField, Spinner } from "@/components/common"
import { FormError } from "@/components/forms"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  compareAttendance,
  createShift,
  createSwapRequest,
  decideSwapRequest,
  deleteShift,
  getShift,
  listAttendance,
  listShifts,
  listSwapRequests,
  updateShift,
} from "@/lib/api/endpoints/back-office"
import { listStaff } from "@/lib/api/endpoints/staff"
import { friendlyError, isApiError } from "@/lib/api/errors"
import type { AttendanceComparison, Shift, Staff } from "@/lib/api/types"
import { cn } from "@/lib/utils"

// --- dates (all local time) ---------------------------------------------------

function startOfWeek(d: Date) {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7)) // Monday
  return out
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })
const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const hm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`

function hours(startIso: string, endIso: string) {
  const h = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3_600_000
  return `${Number.isInteger(h) ? h : h.toFixed(1)}h`
}

// --- shared data --------------------------------------------------------------

function useStaff() {
  const { shopId, call, key } = useShopApi()
  return useQuery({ queryKey: key("staff"), queryFn: () => call((t) => listStaff(shopId, t)) })
}

const nameOf = (staff: Staff[] | undefined, id: string) => staff?.find((s) => s.id === id)?.fullName ?? "Former staff"

// --- shift form ------------------------------------------------------------------

function ShiftDialog({
  open,
  shift,
  defaultDay,
  staff,
  onClose,
}: {
  open: boolean
  shift: Shift | null
  defaultDay: Date
  staff: Staff[]
  onClose: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shift ? "Edit shift" : "Add a shift"}</DialogTitle>
          <DialogDescription>A finish time before the start runs past midnight.</DialogDescription>
        </DialogHeader>
        {open && <ShiftForm shift={shift} defaultDay={defaultDay} staff={staff} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function ShiftForm({ shift, defaultDay, staff, onClose }: { shift: Shift | null; defaultDay: Date; staff: Staff[]; onClose: () => void }) {
  const { shopId, call, key } = useShopApi()
  const queryClient = useQueryClient()
  const start = shift ? new Date(shift.startTime) : new Date(defaultDay.getFullYear(), defaultDay.getMonth(), defaultDay.getDate(), 9)
  const end = shift ? new Date(shift.endTime) : new Date(defaultDay.getFullYear(), defaultDay.getMonth(), defaultDay.getDate(), 17)
  const [staffId, setStaffId] = useState(shift?.staffId ?? "")
  const [day, setDay] = useState(ymd(start))
  const [from, setFrom] = useState(hm(start))
  const [to, setTo] = useState(hm(end))
  const [notes, setNotes] = useState(shift?.notes ?? "")
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = staffId && /^\d{4}-\d{2}-\d{2}$/.test(day) && /^\d{2}:\d{2}$/.test(from) && /^\d{2}:\d{2}$/.test(to) && from !== to

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid) return
    const [y, m, d] = day.split("-").map(Number)
    const [fh, fm] = from.split(":").map(Number)
    const [th, tm] = to.split(":").map(Number)
    const startAt = new Date(y, m - 1, d, fh, fm)
    const endAt = new Date(y, m - 1, d, th, tm)
    if (endAt <= startAt) endAt.setDate(endAt.getDate() + 1) // overnight
    const input = {
      staffId,
      startTime: startAt.toISOString(),
      endTime: endAt.toISOString(),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }
    setPending(true)
    setError(null)
    try {
      if (shift) await call((t) => updateShift(shopId, shift.id, input, t))
      else await call((t) => createShift(shopId, input, t))
      await queryClient.invalidateQueries({ queryKey: key("rota") })
      toast.success(shift ? "Shift saved" : "Shift added")
      onClose()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium">
        Who
        <SelectField
          value={staffId}
          onChange={setStaffId}
          placeholder="Choose a staff member"
          options={staff.map((s) => ({ value: s.id, label: s.fullName }))}
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Day
        <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Starts
          <Input type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Finishes
          <Input type="time" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Notes (optional)
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opening, till 2, training…" />
      </label>
      <FormError message={error} />
      <Button type="submit" size="lg" disabled={!valid || pending}>
        {pending && <Spinner />}
        {shift ? "Save shift" : "Add shift"}
      </Button>
      {shift && (
        <Button type="button" variant="outline" size="lg" onClick={() => setDeleting(true)}>
          <Trash2 /> Delete shift
        </Button>
      )}
      {shift && (
        <ConfirmDialog
          open={deleting}
          onOpenChange={setDeleting}
          title="Delete this shift?"
          description="It's removed from the rota."
          confirmLabel="Delete"
          destructive
          onConfirm={async () => {
            await call((t) => deleteShift(shopId, shift.id, t))
            await queryClient.invalidateQueries({ queryKey: key("rota") })
            toast.success("Shift deleted")
            onClose()
          }}
        />
      )}
    </form>
  )
}

// --- swap request form (staff asking for their own shift) ---------------------------

function SwapDialog({ shift, staff, onClose }: { shift: Shift | null; staff: Staff[]; onClose: () => void }) {
  const { shopId, call, key, staffId } = useShopApi()
  const queryClient = useQueryClient()
  const [toStaffId, setToStaffId] = useState("")
  const [notes, setNotes] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const others = staff.filter((s) => s.id !== (shift?.staffId ?? staffId))

  async function submit() {
    if (!shift || !toStaffId) return
    setPending(true)
    setError(null)
    try {
      await call((t) =>
        createSwapRequest(shopId, { shiftId: shift.id, toStaffId, ...(notes.trim() ? { notes: notes.trim() } : {}) }, t)
      )
      await queryClient.invalidateQueries({ queryKey: key("rota") })
      toast.success("Swap requested — a manager will approve it")
      setToStaffId("")
      setNotes("")
      onClose()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={shift !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ask to swap this shift</DialogTitle>
          <DialogDescription>
            {shift ? `${shortDay(shift.startTime)}, ${time(shift.startTime)}–${time(shift.endTime)}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Give it to
            <SelectField
              value={toStaffId}
              onChange={setToStaffId}
              placeholder="Choose a colleague"
              options={others.map((s) => ({ value: s.id, label: s.fullName }))}
            />
          </label>
          <Input aria-label="Note" placeholder="Note (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <FormError message={error} />
          <Button size="lg" disabled={!toStaffId || pending} onClick={submit}>
            {pending && <Spinner />}
            Request swap
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// --- tabs -------------------------------------------------------------------------

function WeekTab({ weekStart }: { weekStart: Date }) {
  const { shopId, call, key, can, staffId, actor } = useShopApi()
  const staff = useStaff()
  const weekEnd = addDays(weekStart, 7)
  const shifts = useQuery({
    queryKey: key("rota", "shifts", weekStart.toISOString()),
    queryFn: () => call((t) => listShifts(shopId, weekStart, weekEnd, t)),
    retry: (count, err) => !isApiError(err, 400) && count < 2,
  })
  const [editing, setEditing] = useState<Shift | "new" | null>(null)
  const [newDay, setNewDay] = useState(weekStart)
  const [swapping, setSwapping] = useState<Shift | null>(null)
  const canManage = can("manage_rota")
  const today = new Date()

  if (shifts.isError && isApiError(shifts.error, 400)) {
    return (
      <EmptyState
        title="The rota is switched off for this shop"
        description={actor === "owner" ? "Turn it on in Shop settings." : "Ask the owner to switch it on."}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {shifts.isPending && <LoadingRows rows={4} />}
      {shifts.isError && <ErrorState error={shifts.error} onRetry={() => shifts.refetch()} />}
      {shifts.data &&
        Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((day) => {
          const dayShifts = shifts.data
            .filter((s) => sameDay(new Date(s.startTime), day))
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
          return (
            <section key={day.toISOString()} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className={cn("font-semibold", sameDay(day, today) && "underline underline-offset-4")}>{dayLabel(day)}</h3>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Add a shift on ${dayLabel(day)}`}
                    onClick={() => {
                      setNewDay(day)
                      setEditing("new")
                    }}
                  >
                    <Plus /> Shift
                  </Button>
                )}
              </div>
              {dayShifts.length === 0 ? (
                <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">No shifts</p>
              ) : (
                <ul className="flex flex-col divide-y rounded-xl border">
                  {dayShifts.map((s) => {
                    const mine = s.staffId === staffId
                    const body = (
                      <>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="flex flex-wrap items-center gap-2 font-medium">
                            {nameOf(staff.data, s.staffId)}
                            {mine && <Badge variant="secondary">You</Badge>}
                          </span>
                          {s.notes && <span className="text-sm text-muted-foreground">{s.notes}</span>}
                        </span>
                        <span className="text-right tabular-nums">
                          {time(s.startTime)}–{time(s.endTime)}
                          <span className="block text-sm text-muted-foreground">{hours(s.startTime, s.endTime)}</span>
                        </span>
                      </>
                    )
                    return (
                      <li key={s.id} className="flex items-center gap-2">
                        {canManage ? (
                          <button
                            type="button"
                            onClick={() => setEditing(s)}
                            className="flex min-h-14 w-full items-center gap-3 p-3 text-left hover:bg-muted/50"
                          >
                            {body}
                          </button>
                        ) : (
                          <div className="flex min-h-14 w-full items-center gap-3 p-3">{body}</div>
                        )}
                        {mine && actor === "staff" && new Date(s.startTime) > today && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="mr-2"
                            aria-label="Ask to swap this shift"
                            onClick={() => setSwapping(s)}
                          >
                            <ArrowLeftRight />
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}

      <ShiftDialog
        open={editing !== null}
        shift={editing === "new" ? null : editing}
        defaultDay={newDay}
        staff={staff.data ?? []}
        onClose={() => setEditing(null)}
      />
      <SwapDialog shift={swapping} staff={staff.data ?? []} onClose={() => setSwapping(null)} />
    </div>
  )
}

function SwapsTab() {
  const { shopId, call, key, can } = useShopApi()
  const queryClient = useQueryClient()
  const staff = useStaff()
  const swaps = useQuery({
    queryKey: key("rota", "swaps"),
    queryFn: () => call((t) => listSwapRequests(shopId, undefined, t)),
    retry: (count, err) => !isApiError(err, 400) && count < 2,
  })
  const shiftIds = [...new Set((swaps.data ?? []).map((s) => s.shiftId))]
  const shifts = useQueries({
    queries: shiftIds.map((id) => ({
      queryKey: key("rota", "shift", id),
      queryFn: () => call((t) => getShift(shopId, id, t)),
      retry: false,
    })),
  })
  const shiftById = new Map(shifts.flatMap((q) => (q.data ? [[q.data.id, q.data] as const] : [])))
  const [busy, setBusy] = useState<string | null>(null)
  const canManage = can("manage_rota")
  const sorted = [...(swaps.data ?? [])].sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending") || b.createdAt.localeCompare(a.createdAt)
  )

  async function decide(id: string, decision: "approve" | "reject") {
    setBusy(id)
    try {
      await call((t) => decideSwapRequest(shopId, id, decision, t))
      await queryClient.invalidateQueries({ queryKey: key("rota") })
      toast.success(decision === "approve" ? "Swap approved — the rota is updated" : "Swap rejected")
    } catch (err) {
      toast.error(friendlyError(err))
    } finally {
      setBusy(null)
    }
  }

  if (swaps.isError && isApiError(swaps.error, 400)) return <EmptyState title="The rota is switched off for this shop" />

  return (
    <div className="flex flex-col gap-3">
      {swaps.isPending && <LoadingRows />}
      {swaps.isError && <ErrorState error={swaps.error} onRetry={() => swaps.refetch()} />}
      {swaps.data?.length === 0 && (
        <EmptyState title="No swap requests" description="Staff ask to swap from their own shifts on the counter." />
      )}
      {sorted.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {sorted.map((r) => {
            const shift = shiftById.get(r.shiftId)
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {nameOf(staff.data, r.fromStaffId)} → {nameOf(staff.data, r.toStaffId)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {shift ? `${shortDay(shift.startTime)}, ${time(shift.startTime)}–${time(shift.endTime)}` : "Shift"}
                    {r.notes ? ` · ${r.notes}` : ""}
                  </p>
                </div>
                {r.status === "pending" && canManage ? (
                  <div className="flex gap-2">
                    <Button variant="outline" disabled={busy === r.id} onClick={() => decide(r.id, "reject")}>
                      <X /> Reject
                    </Button>
                    <Button disabled={busy === r.id} onClick={() => decide(r.id, "approve")}>
                      {busy === r.id ? <Spinner /> : <Check />} Approve
                    </Button>
                  </div>
                ) : (
                  <Badge variant={r.status === "approved" ? "secondary" : "outline"}>
                    {r.status === "pending" ? "Waiting" : r.status === "approved" ? "Approved" : "Rejected"}
                  </Badge>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const ATTENDANCE_LABELS: Record<AttendanceComparison["status"], string> = {
  completed: "Worked",
  in_progress: "On shift now",
  no_show: "Didn't clock in",
  unscheduled: "Not on the rota",
}

function AttendanceTab({ weekStart }: { weekStart: Date }) {
  const { shopId, call, key, can } = useShopApi()
  const staff = useStaff()
  const weekEnd = addDays(weekStart, 7)
  const canManage = can("manage_rota")
  const comparison = useQuery({
    queryKey: key("rota", "attendance", weekStart.toISOString(), canManage ? "all" : "mine"),
    queryFn: () =>
      call(async (t): Promise<AttendanceComparison[]> => {
        if (canManage) return compareAttendance(shopId, weekStart, weekEnd, t)
        // Without manage_rota the API returns only your own clock-ins.
        const records = await listAttendance(shopId, weekStart, weekEnd, t)
        return records.map((r) => ({
          shiftId: null,
          staffId: r.staffId,
          scheduledStart: null,
          scheduledEnd: null,
          clockedInAt: r.clockedInAt,
          clockedOutAt: r.clockedOutAt,
          status: r.clockedOutAt ? "completed" : "in_progress",
        }))
      }),
    retry: (count, err) => !isApiError(err, 400) && count < 2,
  })
  const now = new Date()
  const rows = [...(comparison.data ?? [])]
    // A shift that hasn't started yet isn't a no-show.
    .filter((r) => !(r.status === "no_show" && r.scheduledStart && new Date(r.scheduledStart) > now))
    .sort((a, b) => (b.scheduledStart ?? b.clockedInAt ?? "").localeCompare(a.scheduledStart ?? a.clockedInAt ?? ""))

  if (comparison.isError && isApiError(comparison.error, 400)) return <EmptyState title="The rota is switched off for this shop" />

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {canManage ? "Rota against actual clock-ins for this week." : "Your clock-ins this week."}
      </p>
      {comparison.isPending && <LoadingRows />}
      {comparison.isError && <ErrorState error={comparison.error} onRetry={() => comparison.refetch()} />}
      {comparison.data && rows.length === 0 && <EmptyState title="Nothing to show for this week yet" />}
      {rows.length > 0 && (
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((r, i) => (
            <li key={`${r.shiftId ?? "x"}-${r.clockedInAt ?? i}`} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{nameOf(staff.data, r.staffId)}</p>
                <p className="text-sm text-muted-foreground">
                  {r.scheduledStart && r.scheduledEnd
                    ? `Rota ${shortDay(r.scheduledStart)} ${time(r.scheduledStart)}–${time(r.scheduledEnd)}`
                    : r.clockedInAt
                      ? shortDay(r.clockedInAt)
                      : ""}
                </p>
                {r.clockedInAt && (
                  <p className="text-sm">
                    Clocked {time(r.clockedInAt)}–{r.clockedOutAt ? time(r.clockedOutAt) : "now"}
                    {r.clockedOutAt ? ` · ${hours(r.clockedInAt, r.clockedOutAt)}` : ""}
                  </p>
                )}
              </div>
              <Badge variant={r.status === "no_show" ? "destructive" : r.status === "completed" ? "secondary" : "outline"}>
                {ATTENDANCE_LABELS[r.status]}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function RotaScreen() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [tab, setTab] = useState("week")
  const thisWeek = sameDay(weekStart, startOfWeek(new Date()))
  const end = addDays(weekStart, 6)
  const label = `${weekStart.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => setWeekStart((w) => addDays(w, -7))}>
          <ChevronLeft />
        </Button>
        <span className="min-w-36 text-center font-semibold tabular-nums">{label}</span>
        <Button variant="outline" size="icon" aria-label="Next week" onClick={() => setWeekStart((w) => addDays(w, 7))}>
          <ChevronRight />
        </Button>
        {!thisWeek && (
          <Button variant="ghost" onClick={() => setWeekStart(startOfWeek(new Date()))}>
            This week
          </Button>
        )}
      </div>
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList>
          <TabsTrigger value="week">Shifts</TabsTrigger>
          <TabsTrigger value="swaps">Swaps</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
        </TabsList>
        <TabsContent value="week" className="pt-4">
          <WeekTab weekStart={weekStart} />
        </TabsContent>
        <TabsContent value="swaps" className="pt-4">
          <SwapsTab />
        </TabsContent>
        <TabsContent value="attendance" className="pt-4">
          <AttendanceTab weekStart={weekStart} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
