import Link from "next/link";
import { CartButton } from "@/components/cart/CartProvider";

export function SiteHeader() {
  return (
    <header className="relative z-30 border-b border-hairline/70 bg-cream/90 backdrop-blur supports-[backdrop-filter]:bg-cream/75">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2 rounded-lg" aria-label="Daily Brew home">
          <Logo />
          <span className="font-display text-[22px] font-semibold tracking-tight">Daily Brew</span>
        </Link>
        <CartButton />
      </div>
    </header>
  );
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="var(--espresso)" />
      <ellipse cx="16" cy="16" rx="6.5" ry="9" fill="var(--accent)" transform="rotate(-25 16 16)" />
      <path d="M13.8 8.5c-2.6 4.2 2.4 6.6-.2 15" stroke="var(--espresso)" strokeWidth="1.6" fill="none" strokeLinecap="round" transform="rotate(-25 16 16)" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-hairline bg-foam/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>
          <span className="font-display text-base font-semibold text-espresso">Daily Brew</span> · Slow-steeped in small batches.
        </p>
        <p>Demo storefront. Prices in INR, inclusive of taxes. Cart is a mock.</p>
      </div>
    </footer>
  );
}
