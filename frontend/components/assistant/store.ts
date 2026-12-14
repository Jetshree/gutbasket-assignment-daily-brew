"use client";
// Brew Buddy client state: conversation, the product it's scoped to, panel open/prefill. A tiny external store
// (useSyncExternalStore) so the always-mounted launcher and the lazy-loaded panel share one source of truth.
// The conversation + context persist in sessionStorage, so moving between product pages keeps the chat.
import { useSyncExternalStore } from "react";
import { ASSISTANT_OPEN_EVENT, type AssistantOpenRequest } from "@/lib/assistant-bus";

export type ChatOffer = {
  id: string;
  type: "percent_off" | "bxgy";
  headline: string;
  code?: string;
  percent?: number;
  buy?: number;
  get?: number;
  endsAt: string;
  offerPrice?: number | null;
};

export type Msg =
  | { id: string; role: "user"; text: string; ts: number }
  | {
      id: string;
      role: "assistant";
      text: string;
      ts: number;
      offer?: ChatOffer | null;
      showOffer?: boolean;
      suggestions?: string[];
      action?: { type: "add_to_cart"; slug: string; name: string; shortName: string; qty: number; done?: boolean };
      local?: boolean; // answered in the browser (no LLM call), e.g. an add-to-cart confirmation
    }
  | { id: string; role: "error"; text: string; ts: number; retry: { question: string; contextSlug: string | null } }
  | { id: string; role: "divider"; text: string; ts: number };

export type PageProduct = { slug: string; name: string; shortName: string; suggestedQuestions: string[] };
export type Ctx = { slug: string; name: string; shortName: string } | null;

type State = {
  open: boolean;
  messages: Msg[];
  context: Ctx; // what the conversation is scoped to (the pill); null = general questions
  pageProduct: PageProduct | null; // the product page currently on screen, if any
  prefill: string | null;
  busy: boolean;
  focusToken: number; // bumps when the panel should (re)focus its input
};

const KEY = "bb-convo-v1";
const MAX_MESSAGES = 60;
let state: State = { open: false, messages: [], context: null, pageProduct: null, prefill: null, busy: false, focusToken: 0 };
let hydrated = false;
const listeners = new Set<() => void>();
let opener: HTMLElement | null = null; // element to return focus to when the panel closes
const SERVER_STATE = state;

function emit() {
  listeners.forEach((l) => l());
}
function persist() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ messages: state.messages.slice(-MAX_MESSAGES), context: state.context }));
  } catch {}
}
function set(patch: Partial<State>, save = false) {
  state = { ...state, ...patch };
  if (save) persist();
  emit();
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Load the saved conversation once, after mount (never during render: keeps SSR/hydration identical). */
export function hydrateFromSession() {
  if (hydrated) return;
  hydrated = true;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (saved && Array.isArray(saved.messages)) {
      // a request in flight when the page was left can't resume: drop nothing, just make sure we're not "busy"
      set({ messages: saved.messages, context: saved.context ?? state.context, busy: false });
    }
  } catch {}
}

export const assistant = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },

  /** A product page is on screen. Switches the conversation to it, with a divider if the chat already has history. */
  enterProductPage(p: PageProduct) {
    hydrateFromSession(); // the page's effect runs before the layout-level root's, so restore history first
    const ctx = { slug: p.slug, name: p.name, shortName: p.shortName };
    const switching = state.context?.slug !== p.slug;
    const hasHistory = state.messages.some((m) => m.role === "user" || m.role === "assistant");
    const messages =
      switching && hasHistory ? [...state.messages, { id: uid(), role: "divider" as const, text: `Now viewing ${p.shortName}`, ts: Date.now() }] : state.messages;
    set({ pageProduct: p, context: switching ? ctx : state.context ?? ctx, messages }, true);
  },
  leaveProductPage(slug: string) {
    if (state.pageProduct?.slug === slug) set({ pageProduct: null });
  },

  open(req: AssistantOpenRequest = {}) {
    hydrateFromSession();
    const active = typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
    if (!state.open && active && active !== document.body && !active.closest("[role=dialog]")) opener = active;
    let context = state.context;
    if (req.productSlug === null) context = null;
    else if (req.productSlug && state.pageProduct?.slug === req.productSlug) {
      const p = state.pageProduct;
      context = { slug: p.slug, name: p.name, shortName: p.shortName };
    }
    const changed = context?.slug !== state.context?.slug;
    const hasHistory = state.messages.some((m) => m.role === "user" || m.role === "assistant");
    const messages =
      changed && hasHistory && context ? [...state.messages, { id: uid(), role: "divider" as const, text: `Now asking about ${context.shortName}`, ts: Date.now() }] : state.messages;
    set({ open: true, context, messages, prefill: req.prefill ?? null, focusToken: state.focusToken + 1 }, true);
  },
  /** The element that opened the panel (consumed once). */
  takeOpener() {
    const o = opener;
    opener = null;
    return o;
  },
  close() {
    set({ open: false, prefill: null });
  },
  clearContext() {
    if (state.context) set({ context: null, messages: [...state.messages, { id: uid(), role: "divider", text: "Now asking general questions", ts: Date.now() }] }, true);
  },
  usePageContext() {
    const p = state.pageProduct;
    if (p) set({ context: { slug: p.slug, name: p.name, shortName: p.shortName }, messages: [...state.messages, { id: uid(), role: "divider", text: `Now asking about ${p.shortName}`, ts: Date.now() }] }, true);
  },
  consumePrefill() {
    if (state.prefill !== null) set({ prefill: null });
  },
  push(m: Msg) {
    set({ messages: [...state.messages, m].slice(-MAX_MESSAGES) }, true);
  },
  remove(id: string) {
    set({ messages: state.messages.filter((m) => m.id !== id) }, true);
  },
  update(id: string, patch: Partial<Msg>) {
    set({ messages: state.messages.map((m) => (m.id === id ? ({ ...m, ...patch } as Msg) : m)) }, true);
  },
  setBusy(busy: boolean) {
    set({ busy });
  },
  reset() {
    set({ messages: [] }, true);
  },
};

/** Listen for "open Brew Buddy" requests from the page (FAQ links, hero button). Returns an unsubscribe. */
export function listenForOpenRequests() {
  const h = (e: Event) => assistant.open((e as CustomEvent<AssistantOpenRequest>).detail ?? {});
  window.addEventListener(ASSISTANT_OPEN_EVENT, h);
  return () => window.removeEventListener(ASSISTANT_OPEN_EVENT, h);
}

export function useAssistant<T>(select: (s: State) => T): T {
  return useSyncExternalStore(assistant.subscribe, () => select(state), () => select(SERVER_STATE));
}
