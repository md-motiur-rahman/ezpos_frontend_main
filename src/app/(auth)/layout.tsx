import Link from "next/link"

// Sign-in style pages: one focused card, white page, works the same on
// tablet, phone and desktop.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-10">
      <Link href="/" className="text-2xl font-semibold tracking-tight">
        EzPOS
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  )
}
