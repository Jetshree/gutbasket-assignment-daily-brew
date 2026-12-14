// Pure offer + price logic. No I/O, no Date.now() inside: callers pass `now`, so the same code runs on the
// server, in the browser after mount, and (mirrored line for line) in backend/content.py.
//
// RULES (keep backend/content.py identical):
//   - A window is half-open: active when startDate <= now < endDate. endDate is EXCLUSIVE.
//   - An offer applies to a product when appliesTo is "all" or lists the slug. With no slug (e.g. the home
//     page) only "all" offers apply.
//   - Overlaps: highest priority wins; ties go to the one ending soonest, then to id (alphabetical), so the
//     choice is deterministic.
//   - Money is whole rupees, rounded half up (Math.floor(x + 0.5)).
import type { Offer, Product } from "./schema.ts";

export const IST = "Asia/Kolkata";

export function isOfferActive(offer: Offer, now: Date): boolean {
  const t = now.getTime();
  return Date.parse(offer.startDate) <= t && t < Date.parse(offer.endDate);
}

export function offerAppliesTo(offer: Offer, productSlug?: string | null): boolean {
  if (offer.appliesTo === "all") return true;
  return productSlug ? offer.appliesTo.includes(productSlug) : false;
}

export function getActiveOffer(offers: readonly Offer[], now: Date, productSlug?: string | null): Offer | null {
  const live = offers.filter((o) => isOfferActive(o, now) && offerAppliesTo(o, productSlug));
  live.sort(
    (a, b) =>
      b.priority - a.priority ||
      Date.parse(a.endDate) - Date.parse(b.endDate) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return live[0] ?? null;
}

/** The next time the active offer could change (an offer starting or ending), for scheduling a re-check. */
export function nextOfferChange(offers: readonly Offer[], now: Date): Date | null {
  const t = now.getTime();
  const times = offers.flatMap((o) => [Date.parse(o.startDate), Date.parse(o.endDate)]).filter((x) => x > t);
  return times.length ? new Date(Math.min(...times)) : null;
}

// ---------- money ----------
export const roundRupees = (x: number) => Math.floor(x + 0.5);

export function priceInfo(product: Pick<Product, "price" | "mrp">, offer: Offer | null) {
  const { price, mrp } = product;
  const savings = mrp - price;
  const percentOff = mrp > 0 ? roundRupees((savings / mrp) * 100) : 0;
  const offerPrice = offer?.type === "percent_off" ? roundRupees(price * (1 - offer.percent / 100)) : null;
  return { price, mrp, savings, percentOff, offerPrice };
}

export const formatINR = (n: number) => "₹" + n.toLocaleString("en-IN");

// ---------- time display ----------
/** "2d 4h 10m", "4h 10m", "10m", or "<1m". */
export function formatTimeLeft(ms: number): string {
  if (ms <= 0) return "0m";
  const totalMin = Math.floor(ms / 60000);
  if (totalMin < 1) return "<1m";
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`].filter(Boolean).join(" ");
}

/** Human end time in IST. endDate is exclusive, so show the last minute the offer is valid: "31 Dec, 11:59 pm IST". */
export function formatOfferEnd(offer: Pick<Offer, "endDate">): string {
  const last = new Date(Date.parse(offer.endDate) - 60_000);
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(last);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} ${get("month")}, ${get("hour")}:${get("minute")} ${get("dayPeriod").toLowerCase()} IST`;
}

// ---------- preview ----------
/** Parse ?previewDate=...; only ISO strings with an explicit offset are accepted. Returns null when absent/invalid. */
export function parsePreviewDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const v = value.replace(/ (\d{2}:\d{2})$/, "+$1"); // a raw "+" in a query string arrives as a space
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(v)) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t);
}
