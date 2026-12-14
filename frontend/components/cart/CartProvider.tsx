"use client";
// Mock cart: in-memory + sessionStorage, a toast, and a count that "pops". The product page, the sticky buy bar
// and (step 6) Brew Buddy's "add to cart" confirmation all call the same add().
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

type Line = { slug: string; name: string; qty: number };
type Toast = { id: number; text: string };
type Cart = { lines: Line[]; count: number; add: (slug: string, name: string, qty?: number) => void; bump: number };

const CartCtx = createContext<Cart | null>(null);
const KEY = "db-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const [bump, setBump] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(saved)) setLines(saved); // eslint-disable-line react-hooks/set-state-in-effect -- restore after mount (no SSR mismatch)
    } catch {}
  }, []);

  const add = useCallback((slug: string, name: string, qty = 1) => {
    setLines((prev) => {
      const next = prev.some((l) => l.slug === slug)
        ? prev.map((l) => (l.slug === slug ? { ...l, qty: Math.min(99, l.qty + qty) } : l))
        : [...prev, { slug, name, qty }];
      try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    setBump((b) => b + 1);
    clearTimeout(timer.current);
    setToast({ id: Date.now(), text: `Added ${qty} × ${name} to your cart` });
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const count = lines.reduce((n, l) => n + l.qty, 0);

  return (
    <CartCtx.Provider value={{ lines, count, add, bump }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[70] h-0">
        {toast && (
          <div
            key={toast.id}
            className="absolute left-1/2 flex w-[min(92vw,420px)] items-center gap-3 rounded-2xl bg-espresso px-4 py-3 text-foam shadow-warm-lg"
            style={{ animation: "toast-in 320ms var(--ease-out) both", transform: "translateX(-50%)" }}
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sage text-foam">
              <Icon name="check" size={16} strokeWidth={2.5} />
            </span>
            <span className="text-[15px] font-semibold">{toast.text}</span>
          </div>
        )}
      </div>
    </CartCtx.Provider>
  );
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart must be used inside <CartProvider>");
  return c;
}

/** Header cart button with a count that pops on every add. */
export function CartButton() {
  const { count, bump } = useCart();
  return (
    <button type="button" className="icon-btn relative text-espresso hover:bg-foam" aria-label={`Cart (mock), ${count} ${count === 1 ? "item" : "items"}`}>
      <Icon name="cart" />
      {count > 0 && (
        <span key={bump} className="animate-pop tabular absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-berry px-1 text-[11px] font-bold text-foam">
          {count}
        </span>
      )}
    </button>
  );
}
