"use client";
import type { ReactNode } from "react";
import { useOfferClock } from "./useOfferClock";

/** Hides its (server-rendered) children the moment the offer window closes. */
export function OfferPriceLineClient({ endMs, nowMs, children }: { endMs: number; nowMs: number; children: ReactNode }) {
  const now = useOfferClock({ nowMs, endMs });
  return now >= endMs ? null : <>{children}</>;
}
