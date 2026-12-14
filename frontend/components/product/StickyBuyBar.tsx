"use client";
// Mobile-only bottom bar (price + Add to cart) that slides in once the hero CTA has scrolled out of view.
// Its height is exposed as --buybar-h so the assistant launcher (step 6) can sit above it.
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { Icon } from "@/components/ui/Icon";
import { HERO_CTA_ID } from "./BuyBox";

export function StickyBuyBar({ slug, name, shortName, priceLabel, mrpLabel }: { slug: string; name: string; shortName: string; priceLabel: string; mrpLabel: string }) {
  const { add } = useCart();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const cta = document.getElementById(HERO_CTA_ID);
    if (!cta) return;
    // A scroll check, not IntersectionObserver: IO only reports visibility *changes*, so a jump that takes the CTA
    // from below the fold straight to above it (e.g. tapping the rating link to #reviews) would never fire.
    let raf = 0;
    const check = () => {
      raf = 0;
      setShow(cta.getBoundingClientRect().bottom < 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--buybar-h", show ? "76px" : "0px");
    return () => {
      root.style.removeProperty("--buybar-h");
    };
  }, [show]);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-foam/95 shadow-[0_-8px_24px_-12px_rgb(74_52_38/0.25)] backdrop-blur transition-transform duration-300 lg:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)", transitionTimingFunction: "var(--ease-out)" }}
      aria-hidden={!show}
      inert={!show}
    >
      <div className="mx-auto flex h-[76px] max-w-6xl items-center gap-3 px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-roast">{shortName}</p>
          <p className="tabular flex items-baseline gap-2">
            <span className="font-display text-xl font-semibold">{priceLabel}</span>
            <s className="text-sm text-muted">{mrpLabel}</s>
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => add(slug, name, 1)}>
          <Icon name="cart" size={20} />
          Add to cart
        </button>
      </div>
    </div>
  );
}
