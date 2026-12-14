"use client";
// Keyboard-operable accordion: real <button>s with aria-expanded/aria-controls, smooth height via the
// grid-template-rows 0fr -> 1fr technique, rotating chevron. Closed panels are inert (not focusable/read).
import { useId, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { openAssistant } from "@/lib/assistant-bus";

type Faq = { q: string; a: string };

export function FaqAccordion({ faqs, productSlug }: { faqs: Faq[]; productSlug: string }) {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <ul className="card divide-y divide-hairline overflow-hidden">
      {faqs.map((f, i) => {
        const isOpen = open === i;
        const btn = `${base}-q${i}`, panel = `${base}-a${i}`;
        return (
          <li key={f.q}>
            <h3 className="m-0 font-sans text-base">
              <button
                id={btn}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex min-h-14 w-full items-center gap-4 px-5 py-4 text-left text-[17px] font-bold transition-colors hover:bg-cream/60 focus-visible:-outline-offset-2"
              >
                <span className="flex-1">{f.q}</span>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-espresso transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}>
                  <Icon name="chevronDown" size={18} strokeWidth={2.2} />
                </span>
              </button>
            </h3>
            <div
              id={panel}
              role="region"
              aria-labelledby={btn}
              inert={!isOpen}
              className="grid transition-[grid-template-rows] duration-300"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", transitionTimingFunction: "var(--ease-out)" }}
            >
              <div className="overflow-hidden">
                <div className="px-5 pb-5">
                  <p className="text-roast">{f.a}</p>
                  <button
                    type="button"
                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full font-bold text-accent-ink underline-offset-4 hover:underline"
                    onClick={() => openAssistant({ productSlug, prefill: `Tell me more about this: "${f.q}"` })}
                    aria-haspopup="dialog"
                  >
                    Ask Brew Buddy more <Icon name="arrowRight" size={18} />
                  </button>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
