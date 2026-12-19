"use client"

import {
  Boxes,
  Building2,
  CalendarDays,
  ChefHat,
  CreditCard,
  Home,
  LogOut,
  Menu as MenuIcon,
  MonitorSmartphone,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  Store,
  UserRound,
  Users,
  UtensilsCrossed,
} from "lucide-react"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useState } from "react"

import { useSession } from "@/components/auth/session-provider"
import { SelectField } from "@/components/common"
import { BillingBanner } from "@/components/shell/billing-banner"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useShops } from "@/hooks/use-company"
import { cn } from "@/lib/utils"

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; exact?: boolean }

const BUSINESS_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/shops", label: "Shops", icon: Store, exact: true },
  { href: "/menu", label: "Master menu", icon: UtensilsCrossed },
  { href: "/stock", label: "Stock overview", icon: Boxes },
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/company", label: "Company", icon: Building2 },
]

function shopNav(shopId: string): NavItem[] {
  return [
    { href: `/shops/${shopId}/staff`, label: "Staff", icon: Users },
    { href: `/shops/${shopId}/menu`, label: "Shop menu", icon: ChefHat },
    { href: `/shops/${shopId}/orders`, label: "Orders", icon: ReceiptText },
    { href: `/shops/${shopId}/inventory`, label: "Inventory", icon: Package },
    { href: `/shops/${shopId}/safety`, label: "Food safety", icon: ShieldCheck },
    { href: `/shops/${shopId}/rota`, label: "Rota", icon: CalendarDays },
    { href: `/shops/${shopId}`, label: "Shop settings", icon: Settings, exact: true },
  ]
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <ul className="flex flex-col gap-1">
      {items.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
              )}
            >
              <Icon className="size-5 shrink-0" />
              {label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useSession()
  const router = useRouter()
  const params = useParams<{ shopId?: string }>()
  const pathname = usePathname()
  const { data: shops } = useShops()

  const currentShopId = params.shopId ?? shops?.[0]?.id
  const shopSubPath = params.shopId ? pathname.replace(`/shops/${params.shopId}`, "") : "/staff"

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link href="/" onClick={onNavigate} className="px-3 text-xl font-semibold tracking-tight">
        EzPOS
      </Link>

      <nav aria-label="Business" className="flex flex-col gap-2">
        <NavLinks items={BUSINESS_NAV} onNavigate={onNavigate} />
      </nav>

      {shops && shops.length > 0 && currentShopId && (
        <nav aria-label="Shop" className="flex flex-col gap-2">
          <p className="px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Shop</p>
          {shops.length > 1 ? (
            <SelectField
              value={currentShopId}
              onChange={(id) => {
                router.push(`/shops/${id}${shopSubPath || ""}`)
                onNavigate?.()
              }}
              options={shops.map((s) => ({ value: s.id, label: s.name }))}
            />
          ) : (
            <p className="px-3 font-medium">{shops[0].name}</p>
          )}
          <NavLinks items={shopNav(currentShopId)} onNavigate={onNavigate} />
        </nav>
      )}

      <div className="mt-auto flex flex-col gap-1 border-t pt-4">
        {/* The counter is the staff tablet — it signs in with a staff PIN, not this account. */}
        <NavLinks items={[{ href: "/counter", label: "Open counter", icon: MonitorSmartphone }]} onNavigate={onNavigate} />
        <NavLinks items={[{ href: "/account", label: user?.fullName ?? "Account", icon: UserRound }]} onNavigate={onNavigate} />
        <button
          type="button"
          onClick={async () => {
            await signOut()
            router.replace("/login")
          }}
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-5" />
          Sign out
        </button>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="flex min-h-svh w-full">
      {/* Tablet and desktop: persistent sidebar */}
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 overflow-y-auto border-r md:block">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone: top bar + slide-out menu */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4 md:hidden">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            EzPOS
          </Link>
          <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <MenuIcon />
          </Button>
        </header>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="left" className="w-72 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Menu</SheetTitle>
            </SheetHeader>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </SheetContent>
        </Sheet>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
          <BillingBanner />
          {children}
        </main>
      </div>
    </div>
  )
}
