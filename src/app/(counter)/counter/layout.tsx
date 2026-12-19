"use client"

import { useQuery } from "@tanstack/react-query"
import {
  CalendarDays,
  ChefHat,
  ClipboardList,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBasket,
  Users,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"

import { useSession } from "@/components/auth/session-provider"
import { ConfirmDialog, FullPageSpinner } from "@/components/common"
import { ClockButton, ShiftGate } from "@/components/counter/clock-button"
import { ConnectionStatus } from "@/components/counter/connection-status"
import { ExpiryAlert } from "@/components/counter/expiry-alert"
import { OfflineShell } from "@/components/counter/offline-shell"
import { PinLogin } from "@/components/counter/pin-login"
import { StaffSessionProvider, useCounter } from "@/components/counter/staff-session"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getReceiptInfo } from "@/lib/api/endpoints/counter"
import { useConnectivity } from "@/lib/connectivity"
import { ROLE_LABELS, type Permission } from "@/lib/constants"
import { ck } from "@/lib/query-keys"
import { cn } from "@/lib/utils"

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; needs: Permission | null }

const NAV: NavItem[] = [
  { href: "/counter/till", label: "Till", icon: ShoppingBasket, needs: "access_till" },
  { href: "/counter/orders", label: "Orders", icon: ClipboardList, needs: "access_till" },
  { href: "/counter/kitchen", label: "Kitchen", icon: ChefHat, needs: "view_kds" },
]

/** Selling needs the person to be on shift when the shop's rota is on. */
const NEEDS_SHIFT = ["/counter/till", "/counter/orders"]

/**
 * Only the owner has a dashboard login (the API gives staff none), so this
 * shows when the owner is signed in on this device too.
 */
function DashboardLink() {
  const { status } = useSession()
  if (status !== "authenticated") return null
  return (
    <Button variant="outline" nativeButton={false} render={<Link href="/" />} aria-label="Go to the dashboard">
      <LayoutDashboard /> <span className="hidden lg:inline">Dashboard</span>
    </Button>
  )
}

/** Back-of-house pages, behind the "More" menu so the till bar stays uncluttered. */
const MORE: NavItem[] = [
  { href: "/counter/stock", label: "Stock", icon: Package, needs: "view_inventory" },
  { href: "/counter/safety", label: "Food safety", icon: ShieldCheck, needs: "perform_health_safety" },
  { href: "/counter/rota", label: "Rota", icon: CalendarDays, needs: null },
  { href: "/counter/staff", label: "Staff", icon: Users, needs: "manage_staff" },
  { href: "/counter/kitchen-log", label: "Kitchen log", icon: History, needs: "view_kds" },
  { href: "/counter/pin", label: "Change my PIN", icon: KeyRound, needs: null },
]

function CounterFrame({ children }: { children: React.ReactNode }) {
  const { status, session, can, signOut, run } = useCounter()
  const pathname = usePathname()
  const router = useRouter()
  const offline = useConnectivity() === "offline"
  const [confirmLock, setConfirmLock] = useState(false)
  const shop = useQuery({
    queryKey: ck.receiptInfo(session?.staff.shopId ?? ""),
    queryFn: () => run((token, shopId) => getReceiptInfo(token, shopId)),
    enabled: status === "signed-in",
    staleTime: Infinity,
  })

  if (status === "loading") return <FullPageSpinner />
  if (status === "signed-out" || !session) {
    return (
      <div className="flex min-h-svh flex-col">
        <header className="flex h-16 items-center justify-between px-4 md:px-6">
          <span className="text-xl font-semibold tracking-tight">EzPOS</span>
          <DashboardLink />
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-8">
          <PinLogin />
        </main>
      </div>
    )
  }

  const nav = NAV.filter((n) => n.needs === null || can(n.needs))
  const more = MORE.filter((n) => n.needs === null || can(n.needs))
  const inMore = more.find((n) => pathname.startsWith(n.href))

  return (
    <div className="flex h-svh flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b px-3 md:px-5">
        <div className="hidden min-w-0 flex-col leading-tight sm:flex">
          <span className="truncate font-semibold">{shop.data?.name ?? "EzPOS"}</span>
          <span className="truncate text-sm text-muted-foreground">
            {session.staff.fullName} · {ROLE_LABELS[session.staff.role]}
          </span>
        </div>
        <nav aria-label="Counter" className="flex flex-1 justify-center gap-1">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium",
                  active ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                )}
              >
                <Icon className="size-5" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            )
          })}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label="More"
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium",
                    inMore ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  )}
                />
              }
            >
              {inMore ? <inMore.icon className="size-5" /> : <Menu className="size-5" />}
              <span className="hidden sm:inline">{inMore?.label ?? "More"}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {more.map(({ href, label, icon: Icon }) => (
                <DropdownMenuItem key={href} onClick={() => router.push(href)} className="text-base">
                  <Icon className="size-5" /> {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <ConnectionStatus />
        <ExpiryAlert />
        <DashboardLink />
        <ClockButton />
        <Button
          variant="outline"
          onClick={() => (offline ? setConfirmLock(true) : signOut())}
          aria-label="Lock the till to switch user — you stay on shift"
        >
          <Lock /> <span className="hidden sm:inline">Lock</span>
        </Button>
      </header>
      <main className="min-h-0 flex-1">
        {nav.length === 0 && !inMore ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-muted-foreground">
            Your role can&apos;t use the till or the kitchen screen. Find your rota and other pages under More.
          </div>
        ) : NEEDS_SHIFT.some((p) => pathname.startsWith(p)) ? (
          <ShiftGate>{children}</ShiftGate>
        ) : (
          children
        )}
      </main>
      <ConfirmDialog
        open={confirmLock}
        onOpenChange={setConfirmLock}
        title="Lock the till while offline?"
        description="Signing in needs the connection, so nobody can unlock it until it's back. Offline sales stay saved either way."
        confirmLabel="Lock anyway"
        destructive
        onConfirm={() => signOut()}
      />
    </div>
  )
}

export default function CounterLayout({ children }: { children: React.ReactNode }) {
  return (
    <StaffSessionProvider>
      <OfflineShell />
      <CounterFrame>{children}</CounterFrame>
    </StaffSessionProvider>
  )
}
