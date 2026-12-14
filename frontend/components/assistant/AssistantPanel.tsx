"use client";
// Brew Buddy panel (lazy-loaded). Bottom sheet on mobile (~90vh, drag handle, swipe down to close), right drawer
// (400px) on desktop. Dialog semantics: role="dialog" + aria-modal, focus trap, Esc closes, focus returns to the
// opener. New assistant messages are announced via a polite live region.
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import type { AssistantContent } from "@/lib/schema";
import { formatINR } from "@/lib/offers";
import { useCart } from "@/components/cart/CartProvider";
import { CopyCode } from "@/components/offer/CopyCode";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "./Markdown";
import { addToCartIntent, askBrewBuddy, ChatError, checkHealth, offerIsRelevant } from "./api";
import { assistant, uid, useAssistant, type ChatOffer, type Msg } from "./store";

const FRIENDLY: Record<ChatError["kind"], string> = {
  offline: "I can't reach the Brew Buddy server right now. It may be restarting; please try again in a moment.",
  timeout: "That took longer than it should. Mind trying again?",
  server: "Something went wrong on my side while brewing that answer.",
  bad_request: "I couldn't process that message. Could you rephrase it?",
};
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export default function AssistantPanel({ content }: { content: AssistantContent }) {
  const open = useAssistant((s) => s.open);
  const messages = useAssistant((s) => s.messages);
  const context = useAssistant((s) => s.context);
  const pageProduct = useAssistant((s) => s.pageProduct);
  const busy = useAssistant((s) => s.busy);
  const prefill = useAssistant((s) => s.prefill);
  const focusToken = useAssistant((s) => s.focusToken);

  const [input, setInput] = useState("");
  const [online, setOnline] = useState<boolean | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false); // drives the enter animation one frame after mount
  const [shown, setShown] = useState(open); // visibility: on while open and during the exit animation
  if (open && !shown) setShown(true); // render-phase sync: visible in the same commit that opens it
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setShown(false), 450);
    return () => clearTimeout(t);
  }, [open]);

  // ── open / close lifecycle: animation, focus, scroll lock, health check ──
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => setVisible(true));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    checkHealth().then(setOnline);
    return () => {
      cancelAnimationFrame(raf);
      setVisible(false);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // prefill (FAQ "Ask Brew Buddy more") whenever the panel is (re)opened
  useEffect(() => {
    if (!open || prefill === null) return;
    setInput(prefill); // eslint-disable-line react-hooks/set-state-in-effect -- one-shot prefill handed over by the store
    assistant.consumePrefill();
  }, [open, focusToken, prefill]);

  // On a real open -> closed transition (not an effect cleanup, which Strict Mode also runs on mount), return focus
  // to whatever opened the panel (recorded by the store at open time, never an element inside the panel).
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open) {
      const opener = assistant.takeOpener();
      if (opener && document.contains(opener)) setTimeout(() => opener.focus({ preventScroll: true }), 0);
    }
    wasOpen.current = open;
  }, [open]);

  // Focus the input when the panel opens. Browsers can transiently refuse focus in the opening frames (the element
  // just went from visibility:hidden to visible, and the clicked launcher is being hidden), so verify that focus
  // actually landed and retry on the next frames until it does.
  useEffect(() => {
    if (!open) return;
    let raf = 0, tries = 0;
    const attempt = () => {
      const el = inputRef.current;
      if (el && document.activeElement !== el) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(el.value.length, el.value.length);
      }
      if (document.activeElement !== el && tries++ < 30) raf = requestAnimationFrame(attempt);
    };
    raf = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(raf);
  }, [open, visible, focusToken]);

  // Esc closes
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && assistant.close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // keep the newest message in view
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: messages.length > 1 ? "smooth" : "auto" });
  }, [messages.length, busy, open]);

  // auto-grow the textarea (1–4 lines)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input]);

  // ── focus trap ──
  const onPanelKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key !== "Tab" || !panelRef.current) return;
    const f = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')).filter(
      (el) => el.offsetParent !== null,
    );
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // ── swipe down to close (mobile sheet only) ──
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const onDragStart = (e: ReactPointerEvent) => {
    if (window.matchMedia("(min-width: 1024px)").matches || (e.target as HTMLElement).closest("button")) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: ReactPointerEvent) => {
    const d = drag.current, p = panelRef.current;
    if (!d || !p) return;
    d.dy = Math.max(0, e.clientY - d.y);
    p.style.transition = "none";
    p.style.transform = `translateY(${d.dy}px)`;
  };
  const onDragEnd = () => {
    const d = drag.current, p = panelRef.current;
    drag.current = null;
    if (!d || !p) return;
    const velocity = d.dy / Math.max(1, performance.now() - d.t); // px/ms
    p.style.transition = "";
    p.style.transform = "";
    if (d.dy > 120 || (d.dy > 40 && velocity > 0.6)) assistant.close();
  };

  // ── sending ──
  const ask = useCallback(async (question: string, contextSlug: string | null) => {
    assistant.setBusy(true);
    try {
      const r = await askBrewBuddy(question, contextSlug);
      assistant.push({
        id: uid(),
        role: "assistant",
        text: r.answer || "Sorry, I don't have an answer for that. Our support team can help.",
        ts: Date.now(),
        offer: r.offer ?? null,
        showOffer: offerIsRelevant(question, r.answer, r.offer),
        suggestions: r.suggestions ?? [],
      });
    } catch (e) {
      const kind = e instanceof ChatError ? e.kind : "server";
      if (kind === "offline") setOnline(false);
      assistant.push({ id: uid(), role: "error", text: FRIENDLY[kind], ts: Date.now(), retry: { question, contextSlug } });
    } finally {
      assistant.setBusy(false);
    }
  }, []);

  const send = useCallback(
    (raw: string) => {
      const q = raw.trim();
      if (!q || assistant.get().busy) return;
      setInput("");
      const ctx = assistant.get().context;
      assistant.push({ id: uid(), role: "user", text: q, ts: Date.now() });

      // "Add it to my cart" is an action, not a question: confirm in the browser, no LLM call.
      const qty = addToCartIntent(q);
      if (qty) {
        assistant.push(
          ctx
            ? { id: uid(), role: "assistant", local: true, ts: Date.now(), text: `Sure! Tap below to add ${qty} × ${ctx.shortName} to your cart.`, action: { type: "add_to_cart", slug: ctx.slug, name: ctx.name, shortName: ctx.shortName, qty } }
            : { id: uid(), role: "assistant", local: true, ts: Date.now(), text: "Happy to help you order! Open the product you'd like and tap **Ask about this product**, then ask me to add it." },
        );
        return;
      }
      void ask(q, ctx?.slug ?? null);
    },
    [ask],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  const retry = (m: Extract<Msg, { role: "error" }>) => {
    if (assistant.get().busy) return;
    assistant.remove(m.id);
    void ask(m.retry.question, m.retry.contextSlug);
  };

  const suggestions =
    context && pageProduct?.slug === context.slug ? pageProduct.suggestedQuestions : context ? [] : content.generalSuggestions;
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" || m.role === "user");
  const followUps = lastAssistant?.role === "assistant" && !busy ? lastAssistant.suggestions ?? [] : [];

  return (
    <>
      <div className="bb-backdrop fixed inset-0 z-[55] bg-espresso/40 backdrop-blur-[2px]" data-open={open && visible ? "" : undefined} onClick={() => assistant.close()} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bb-title"
        aria-describedby="bb-context"
        data-shown={shown ? "" : undefined} /* visibility: on in the same commit as open, off after the exit animation */
        data-open={open && visible ? "" : undefined} /* transform: one frame later, so the entrance animates */
        inert={!open}
        onKeyDown={onPanelKeyDown}
        className="bb-panel fixed z-[60] flex flex-col overflow-hidden bg-cream"
      >
        {/* drag handle + header (drag area on mobile) */}
        <div className="shrink-0 touch-none select-none border-b border-hairline bg-foam" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
          <div className="flex justify-center pt-2.5 lg:hidden" aria-hidden="true">
            <span className="h-1.5 w-11 rounded-full bg-hairline" />
          </div>
          <div className="flex items-center gap-3 px-4 pb-3 pt-2 lg:pt-4">
            <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-espresso text-accent">
              <Icon name="cup" size={24} />
              <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-foam ${online === false ? "bg-berry" : online ? "bg-sage" : "bg-hairline"}`} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="bb-title" className="font-display text-xl leading-tight">
                {content.name}
              </h2>
              <p className="text-[13px] font-semibold text-muted">{online === false ? "Offline" : online ? "Online" : "Connecting…"}</p>
            </div>
            <button type="button" className="icon-btn text-roast hover:bg-cream disabled:opacity-40" onClick={() => assistant.reset()} disabled={busy || messages.length === 0} aria-label="Start a new conversation" title="New conversation">
              <Icon name="refresh" size={20} />
            </button>
            <button type="button" className="icon-btn text-roast hover:bg-cream" onClick={() => assistant.close()} aria-label="Close Brew Buddy">
              <Icon name="close" size={22} />
            </button>
          </div>
          {/* context pill */}
          <div id="bb-context" className="flex flex-wrap items-center gap-2 px-4 pb-3">
            {context ? (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1 text-sm font-semibold text-espresso">
                <span className="truncate">
                  Asking about: <strong>{context.shortName}</strong>
                </span>
                <button type="button" onClick={() => assistant.clearContext()} className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-white/60" aria-label={`Stop asking about ${context.shortName}; ask general questions`}>
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              </span>
            ) : (
              <>
                <span className="rounded-full border border-hairline bg-cream px-3 py-1.5 text-sm font-semibold text-roast">General questions</span>
                {pageProduct && (
                  <button type="button" onClick={() => assistant.usePageContext()} className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-sm font-bold text-accent-ink hover:underline">
                    Ask about {pageProduct.shortName} <Icon name="arrowRight" size={15} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* conversation */}
        <div ref={logRef} className="flex-1 overflow-y-auto overscroll-contain px-4 py-5" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation">
          {messages.length === 0 ? (
            <EmptyState content={content} productName={context?.shortName ?? null} suggestions={suggestions} onPick={send} disabled={busy} />
          ) : (
            <ul className="space-y-4">
              {messages.map((m) => (
                <MessageItem key={m.id} m={m} onRetry={retry} busy={busy} />
              ))}
            </ul>
          )}
          {busy && <Typing />}
          {followUps.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[13px] font-bold uppercase tracking-wider text-muted">You could also ask</p>
              <Chips items={followUps} onPick={send} disabled={busy} />
            </div>
          )}
        </div>

        {/* composer */}
        <form onSubmit={onSubmit} className="shrink-0 border-t border-hairline bg-foam p-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <div className="flex items-end gap-2 rounded-[22px] border border-hairline bg-cream p-1.5 pl-4 focus-within:border-accent-ink">
            <label htmlFor="bb-input" className="sr-only">
              Message Brew Buddy
            </label>
            <textarea
              id="bb-input"
              ref={inputRef}
              rows={1}
              maxLength={500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder={context ? `Ask about ${context.shortName}…` : "Ask Brew Buddy anything…"}
              className="max-h-32 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-base leading-6 outline-none placeholder:text-muted"
              style={{ outline: "none" }}
            />
            <button type="submit" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-espresso text-foam transition-transform active:scale-95 disabled:opacity-40" disabled={busy || !input.trim()} aria-label="Send message">
              <Icon name="send" size={20} />
            </button>
          </div>
          <p className="mt-1.5 px-2 text-center text-[12px] text-muted">Brew Buddy answers from Daily Brew&apos;s help pages. Not medical advice.</p>
        </form>
      </div>
    </>
  );
}

function EmptyState({ content, productName, suggestions, onPick, disabled }: { content: AssistantContent; productName: string | null; suggestions: string[]; onPick: (q: string) => void; disabled: boolean }) {
  return (
    <div className="flex flex-col items-center px-2 pt-4 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-accent-soft text-accent-ink">
        <Icon name="cup" size={32} />
      </span>
      <p className="mt-4 font-display text-2xl">{content.greeting}</p>
      <p className="mt-2 max-w-xs text-roast">{productName ? content.productIntro.replace("{product}", productName) : content.intro}</p>
      {suggestions.length > 0 && (
        <div className="mt-6 w-full text-left">
          <p className="mb-2 text-center text-[13px] font-bold uppercase tracking-wider text-muted">Try asking</p>
          <Chips items={suggestions} onPick={onPick} disabled={disabled} />
        </div>
      )}
    </div>
  );
}

function Chips({ items, onPick, disabled }: { items: string[]; onPick: (q: string) => void; disabled: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((q) => (
        <li key={q}>
          <button type="button" disabled={disabled} onClick={() => onPick(q)} className="min-h-11 rounded-2xl border border-hairline bg-foam px-3.5 py-2 text-left text-[15px] font-semibold text-espresso shadow-warm-sm transition-[transform,border-color] hover:border-accent-ink active:scale-[0.98] disabled:opacity-50">
            {q}
          </button>
        </li>
      ))}
    </ul>
  );
}

function MessageItem({ m, onRetry, busy }: { m: Msg; onRetry: (m: Extract<Msg, { role: "error" }>) => void; busy: boolean }) {
  if (m.role === "divider")
    return (
      <li className="flex items-center gap-3 py-1 text-[13px] font-bold text-muted" role="separator">
        <span className="h-px flex-1 bg-hairline" />
        {m.text}
        <span className="h-px flex-1 bg-hairline" />
      </li>
    );
  const time = <time className="mt-1 block px-1 text-[12px] text-muted">{timeFmt.format(m.ts)}</time>;
  if (m.role === "user")
    return (
      <li className="bb-msg flex flex-col items-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-espresso px-4 py-2.5 text-cream">{m.text}</div>
        {time}
      </li>
    );
  if (m.role === "error")
    return (
      <li className="bb-msg flex flex-col items-start">
        <div className="max-w-[90%] rounded-[20px] rounded-bl-md border border-berry/30 bg-berry-soft px-4 py-3 text-espresso">
          <p>{m.text}</p>
          <button type="button" onClick={() => onRetry(m)} disabled={busy} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-foam px-3.5 text-sm font-bold text-berry-ink ring-1 ring-berry/30 disabled:opacity-50">
            <Icon name="refresh" size={16} /> Retry
          </button>
        </div>
        {time}
      </li>
    );
  return (
    <li className="bb-msg flex flex-col items-start">
      <div className="max-w-[90%] break-words rounded-[20px] rounded-bl-md border border-hairline bg-foam px-4 py-3 text-espresso shadow-warm-sm">
        <Markdown text={m.text} />
        {m.showOffer && m.offer && <OfferCard offer={m.offer} />}
        {m.action && <AddToCartAction msg={m} />}
      </div>
      {time}
    </li>
  );
}

function OfferCard({ offer }: { offer: ChatOffer }) {
  return (
    <div className="mt-3 rounded-2xl bg-berry p-3.5 text-foam">
      <p className="flex items-center gap-1.5 text-[15px] font-bold">
        <Icon name="tag" size={17} strokeWidth={2} /> {offer.headline}
      </p>
      {offer.offerPrice != null && offer.code && <p className="tabular mt-1 text-[15px]">This pack: <strong>{formatINR(offer.offerPrice)}</strong> with {offer.code}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        {offer.code && <CopyCode code={offer.code} />}
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold">
          <Icon name="clock" size={14} strokeWidth={2} /> Until {offer.endsAt}
        </span>
      </div>
    </div>
  );
}

function AddToCartAction({ msg }: { msg: Extract<Msg, { role: "assistant" }> }) {
  const { add } = useCart();
  const a = msg.action!;
  if (a.done)
    return (
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1.5 text-sm font-bold text-sage-ink">
        <Icon name="check" size={16} strokeWidth={2.4} /> Added {a.qty} × {a.shortName}
      </p>
    );
  return (
    <button
      type="button"
      className="btn btn-primary mt-3 w-full"
      onClick={() => {
        add(a.slug, a.name, a.qty);
        assistant.update(msg.id, { action: { ...a, done: true } });
      }}
    >
      <Icon name="cart" size={20} /> Add {a.qty} × {a.shortName} to cart
    </button>
  );
}

function Typing() {
  return (
    <div className="bb-msg mt-4 flex items-center gap-2" role="status" aria-label="Brew Buddy is typing">
      <div className="flex items-center gap-1.5 rounded-[20px] rounded-bl-md border border-hairline bg-foam px-4 py-3.5 shadow-warm-sm">
        {[0, 1, 2].map((i) => (
          <svg key={i} width="10" height="13" viewBox="0 0 10 13" className="bean-dot" style={{ animationDelay: `${i * 0.15}s` }} aria-hidden="true">
            <ellipse cx="5" cy="6.5" rx="4.5" ry="6" fill="var(--roast)" />
            <path d="M5 1.2C3 4 7 8.5 5 11.8" stroke="var(--foam)" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          </svg>
        ))}
      </div>
      <span className="text-[13px] text-muted">Brewing an answer…</span>
    </div>
  );
}
