// Server-only: which offer is active for THIS request. Called inside <Suspense> holes, so the decision is made at
// view time (never baked into the prerendered shell) and can't go stale.
import { cache } from "react";
import { connection } from "next/server";
import { getOffers } from "./products.ts";
import { getActiveOffer, nextOfferChange, parsePreviewDate } from "./offers.ts";
import type { Offer } from "./schema.ts";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** ?previewDate=... is honoured in dev, or in production only when ALLOW_PREVIEW_DATES=1 (preview deployments). */
export const PREVIEW_ALLOWED = process.env.NODE_ENV !== "production" || process.env.ALLOW_PREVIEW_DATES === "1";

export type RequestOffer = {
  offer: Offer | null;
  /** The moment the decision was made (server clock, or the preview date). Seeds the client countdown. */
  nowMs: number;
  /** When the active offer could next change (start/end), so an open page can refresh itself. */
  nextChangeMs: number | null;
  preview: { iso: string } | null;
};

// React cache(): the banner and the price line share one evaluation per request.
const resolve = cache(async (previewRaw: string | null, slug: string | null): Promise<RequestOffer> => {
  const preview = PREVIEW_ALLOWED ? parsePreviewDate(previewRaw) : null;
  if (!preview) await connection(); // "now" must be the request time, not the build time
  const now = preview ?? new Date();
  const offers = getOffers();
  return {
    offer: getActiveOffer(offers, now, slug),
    nowMs: now.getTime(),
    nextChangeMs: nextOfferChange(offers, now)?.getTime() ?? null,
    preview: preview ? { iso: preview.toISOString() } : null,
  };
});

export async function getRequestOffer(searchParams: SearchParams, slug: string | null): Promise<RequestOffer> {
  const sp = await searchParams;
  const raw = Array.isArray(sp.previewDate) ? sp.previewDate[0] : sp.previewDate;
  return resolve(raw ?? null, slug);
}
