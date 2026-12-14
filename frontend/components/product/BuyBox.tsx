"use client";
import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { Icon } from "@/components/ui/Icon";
import { openAssistant } from "@/lib/assistant-bus";

export const HERO_CTA_ID = "hero-cta";

export function QuantityStepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="inline-flex h-12 items-center rounded-full border border-hairline bg-foam" role="group" aria-label={`Quantity for ${label}`}>
      <button type="button" className="icon-btn text-roast disabled:opacity-40" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="Decrease quantity">
        <Icon name="minus" size={18} />
      </button>
      <output className="tabular w-8 text-center text-lg font-bold" aria-live="polite" aria-label={`Quantity ${value}`}>
        {value}
      </output>
      <button type="button" className="icon-btn text-roast disabled:opacity-40" onClick={() => onChange(value + 1)} disabled={value >= 10} aria-label="Increase quantity">
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

export function BuyBox({ slug, name, shortName }: { slug: string; name: string; shortName: string }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  return (
    <div className="space-y-3">
      <div id={HERO_CTA_ID} className="flex items-center gap-3">
        <QuantityStepper value={qty} onChange={(n) => setQty(Math.max(1, Math.min(10, n)))} label={shortName} />
        <button type="button" className="btn btn-primary flex-1 text-[17px]" onClick={() => add(slug, name, qty)}>
          <Icon name="cart" size={20} />
          Add to cart
        </button>
      </div>
      <button
        type="button"
        className="btn btn-secondary w-full"
        onClick={() => openAssistant({ productSlug: slug })}
        aria-haspopup="dialog"
      >
        <Icon name="chat" size={20} className="text-accent-ink" />
        Ask about this product
      </button>
    </div>
  );
}
