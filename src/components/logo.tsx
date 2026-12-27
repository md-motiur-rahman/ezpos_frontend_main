import Image from "next/image"

import stacked from "@/assets/logo.png"
import wide from "@/assets/logo-wide.png"

// Unoptimized: served as a hashed build file, which the counter keeps for offline use.

/** Side by side, for page headers. */
export function Logo() {
  return <Image src={wide} alt="EzPOS" className="h-9 w-auto" unoptimized priority />
}

/** The full logo, for sign-in pages. */
export function LogoStacked() {
  return <Image src={stacked} alt="EzPOS" className="h-28 w-auto" unoptimized priority />
}
