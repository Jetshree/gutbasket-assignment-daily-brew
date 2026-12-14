// Client for the Brew Buddy backend (backend/api.py). Always sends `context`, so prices and offers in answers are
// computed server-side from the same /content files the page renders.
import type { ChatOffer } from "./store";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TIMEOUT_MS = 60_000; // the backend retries rate-limited LLM calls with backoff

export type ChatResponse = {
  answer: string;
  path: "cache" | "llm";
  input_tokens: number;
  output_tokens: number;
  retrieved: string[];
  latency_s: number;
  context?: { page: string; product_slug: string | null; product_name: string | null };
  offer?: ChatOffer | null;
  suggestions?: string[];
};

export class ChatError extends Error {
  kind: "offline" | "timeout" | "server" | "bad_request";
  constructor(kind: ChatError["kind"], message: string) {
    super(message);
    this.kind = kind;
  }
}

export async function askBrewBuddy(question: string, productSlug: string | null): Promise<ChatResponse> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let r: Response;
  try {
    r = await fetch(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, context: productSlug ? { page: "product", product_slug: productSlug } : { page: "home" } }),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw (e as Error).name === "AbortError"
      ? new ChatError("timeout", "That took longer than expected.")
      : new ChatError("offline", "I can't reach the Brew Buddy server right now.");
  } finally {
    clearTimeout(t);
  }
  if (!r.ok) {
    let detail = r.statusText;
    try { detail = (await r.json()).detail ?? detail; } catch {}
    throw new ChatError(r.status < 500 ? "bad_request" : "server", typeof detail === "string" ? detail : "Request failed");
  }
  return r.json();
}

export async function checkHealth(): Promise<boolean> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 3000);
  try {
    const r = await fetch(`${API_URL}/api/health`, { signal: ctrl.signal });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

/** "add it to my cart", "add 2 to cart", "buy this", "order it now" -> quantity; null if not an add-to-cart request. */
export function addToCartIntent(text: string): number | null {
  const t = text.toLowerCase();
  const m =
    // between "add" and "to cart" only quantity/pronoun/product words are allowed ("add milk to cart" is not an order)
    t.match(/\badd\s+(?:(\d{1,2})\s+)?(?:(?:it|this|that|these|them|one|a|the|of|pack|packs|bottle|bottles|classic|hazelnut|cold|brew|6|six|x|×)\s+){0,5}to\s+(?:my\s+|the\s+)?(?:cart|basket|bag)\b/) ||
    t.match(/^\s*(?:please\s+)?(?:buy|order)\s+(?:(\d{1,2})\s+)?(?:it|this|one|a pack|this pack)(?:\s+(?:now|please))?\s*[.!]?\s*$/);
  if (!m) return null;
  const n = m[1] ? parseInt(m[1], 10) : 1;
  return Math.min(Math.max(n, 1), 10);
}

/** Show the inline offer card when the exchange is about price/offers or the answer mentions the deal. */
export function offerIsRelevant(question: string, answer: string, offer: ChatOffer | null | undefined): boolean {
  if (!offer) return false;
  if (offer.code && answer.includes(offer.code)) return true;
  return /\b(offer|offers|discount|code|coupon|deal|sale|price|cost|cheap|save|saving|kitne ka|kitna)\b/i.test(question);
}
