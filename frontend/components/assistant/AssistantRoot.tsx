"use client";
// Always-mounted shell of Brew Buddy: the floating launcher, the one-time nudge, and the lazily loaded panel.
// The panel's code (messages, markdown, sheet gestures) is only downloaded on first open.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { AssistantContent } from "@/lib/schema";
import { Icon } from "@/components/ui/Icon";
import { assistant, hydrateFromSession, listenForOpenRequests, useAssistant, type PageProduct } from "./store";

const AssistantPanel = dynamic(() => import("./AssistantPanel"), {
  ssr: false,
  loading: () => <PanelLoading />,
});

export function AssistantRoot({ content }: { content: AssistantContent }) {
  const open = useAssistant((s) => s.open);
  const pageProduct = useAssistant((s) => s.pageProduct);
  const [everOpened, setEverOpened] = useState(false);

  useEffect(() => {
    hydrateFromSession();
    return listenForOpenRequests();
  }, []);
  useEffect(() => {
    if (open) setEverOpened(true); // eslint-disable-line react-hooks/set-state-in-effect -- mount the lazy panel on first open, keep it after
  }, [open]);

  return (
    <>
      <Launcher hidden={open} pageProduct={pageProduct} />
      {everOpened && <AssistantPanel content={content} />}
    </>
  );
}

/** Product pages render this so Brew Buddy knows what the user is looking at. */
export function AssistantPageContext({ product }: { product: PageProduct }) {
  const { slug } = product;
  useEffect(() => {
    assistant.enterProductPage(product);
    return () => assistant.leaveProductPage(slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- product is static per page
  }, [slug]);
  return null;
}

const NUDGE_KEY = "bb-nudged";

function Launcher({ hidden, pageProduct }: { hidden: boolean; pageProduct: PageProduct | null }) {
  const [nudge, setNudge] = useState(false);

  // One-time nudge ~8 s after landing on a product page (once per session, never while the chat is open).
  useEffect(() => {
    if (!pageProduct || hidden) return;
    try { if (sessionStorage.getItem(NUDGE_KEY)) return; } catch { return; }
    const show = setTimeout(() => {
      setNudge(true);
      try { sessionStorage.setItem(NUDGE_KEY, "1"); } catch {}
    }, 8000);
    return () => clearTimeout(show);
  }, [pageProduct, hidden]);
  useEffect(() => {
    if (!nudge) return;
    const t = setTimeout(() => setNudge(false), 12000);
    return () => clearTimeout(t);
  }, [nudge]);

  return (
    <div className={`bb-launcher fixed right-4 z-50 flex flex-col items-end gap-3 transition-[bottom,opacity,transform] duration-300 sm:right-6 ${hidden ? "pointer-events-none translate-y-3 opacity-0" : ""}`}
      /* not `inert`: making the just-clicked (focused) launcher inert triggers the browser's focus fixup, which
         races with focusing the chat input. The modal's focus trap keeps keyboard focus in the panel anyway. */
      aria-hidden={hidden || undefined}
    >
      {nudge && pageProduct && !hidden && (
        <div className="relative max-w-[240px] rounded-2xl rounded-br-md bg-foam px-4 py-3 pr-9 text-[15px] font-semibold text-espresso shadow-warm-lg ring-1 ring-hairline" style={{ animation: "fade-up 400ms var(--ease-out) both" }} role="status">
          <button type="button" className="w-full text-left" onClick={() => { setNudge(false); assistant.open({ productSlug: pageProduct.slug }); }}>
            Questions about {pageProduct.shortName}? Ask me ☕
          </button>
          <button type="button" aria-label="Dismiss" className="absolute right-0.5 top-0.5 grid h-9 w-9 place-items-center rounded-full text-muted hover:text-espresso" onClick={() => setNudge(false)}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => { setNudge(false); assistant.open(pageProduct ? { productSlug: pageProduct.slug } : {}); }}
        className="bb-launch-btn group relative grid h-[60px] w-[60px] place-items-center rounded-full bg-espresso text-foam shadow-warm-lg ring-4 ring-cream/80 transition-transform duration-200 hover:-translate-y-0.5 active:scale-95"
        aria-label="Open Brew Buddy chat"
        aria-haspopup="dialog"
        tabIndex={hidden ? -1 : 0}
      >
        <CupSteam />
      </button>
    </div>
  );
}

function CupSteam() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g stroke="var(--accent)" strokeWidth="2" strokeLinecap="round">
        <path d="M12 9c-1.6-1.6 1.6-2.6 0-4.5" className="animate-steam" />
        <path d="M17 9c-1.6-1.6 1.6-2.6 0-4.5" className="animate-steam" style={{ animationDelay: "0.7s" }} />
      </g>
      <path d="M6 13h17v5.5a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7z" fill="var(--foam)" />
      <path d="M23 14.5h1.5a3 3 0 0 1 0 6H22.6" stroke="var(--foam)" strokeWidth="2.2" />
    </svg>
  );
}

function PanelLoading() {
  return (
    <div className="bb-panel fixed z-[60] flex flex-col gap-3 bg-foam p-5 shadow-warm-lg" data-open="" data-shown="" role="status" aria-label="Loading Brew Buddy">
      <div className="skeleton h-10 w-2/3" />
      <div className="skeleton h-20 w-full" />
      <div className="skeleton h-10 w-1/2" />
    </div>
  );
}
