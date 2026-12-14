"use client";
// A clock seeded from the server's decision time (or the preview date) so the first client render matches the
// server HTML exactly (no hydration flash), then ticks with the real clock, and fires exactly at endMs so offer UI
// disappears the moment the window closes (endDate is exclusive, same rule as the server).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const MAX_TIMEOUT = 2_147_483_647; // setTimeout limit (~24.8 days)

export function useOfferClock({ nowMs, endMs }: { nowMs: number; endMs?: number | null }) {
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const offset = nowMs - Date.now(); // ~0 normally; large in preview mode (time-travel keeps ticking from the preview date)
    const tick = () => setNow(Date.now() + offset);
    const interval = setInterval(tick, 15_000);
    const t = endMs && endMs - nowMs > 0 && endMs - nowMs < MAX_TIMEOUT ? setTimeout(tick, endMs - nowMs + 50) : undefined;
    return () => {
      clearInterval(interval);
      clearTimeout(t);
    };
  }, [nowMs, endMs]);
  return now;
}

/** Re-renders the route (re-evaluating offers on the server) when the next offer starts or ends, so a long-open
 *  tab picks up a scheduled offer even if none is active right now. Not in preview mode (time is frozen there). */
export function OfferRefresher({ nowMs, nextChangeMs }: { nowMs: number; nextChangeMs: number | null }) {
  const router = useRouter();
  useEffect(() => {
    if (!nextChangeMs) return;
    const delay = nextChangeMs - nowMs + 1000;
    if (delay <= 0 || delay >= MAX_TIMEOUT) return;
    const t = setTimeout(() => router.refresh(), delay);
    return () => clearTimeout(t);
  }, [nowMs, nextChangeMs, router]);
  return null;
}
