"use client";
// Slim top bar: offer text, tap-to-copy code, live "Ends in 2d 4h 10m", dismiss (remembered for the session).
// Hides itself the moment the offer window closes (endDate is exclusive, same rule as the server).
import { useEffect, useState } from "react";
import type { Offer } from "@/lib/schema";
import { formatOfferEnd, formatTimeLeft } from "@/lib/offers";
import { Icon } from "@/components/ui/Icon";
import { CopyCode } from "./CopyCode";
import { useOfferClock } from "./useOfferClock";
import { DISMISS_KEY, bannerId } from "./ids";


export function OfferBannerClient({ offer, nowMs }: { offer: Offer; nowMs: number }) {
  const endMs = Date.parse(offer.endDate);
  const now = useOfferClock({ nowMs, endMs });
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === offer.id) setDismissed(true); // eslint-disable-line react-hooks/set-state-in-effect -- session-only state, read after mount
    } catch {}
  }, [offer.id]);

  if (dismissed || now >= endMs) return null;

  const dismiss = () => {
    try { sessionStorage.setItem(DISMISS_KEY, offer.id); } catch {}
    setDismissed(true);
  };

  // Put the copy chip where the code appears in the headline ("Flat 15% off with code BREW15").
  const parts = offer.code && offer.headline.includes(offer.code) ? offer.headline.split(offer.code) : [offer.headline];

  return (
    <div
      id={bannerId(offer.id)}
      role="region"
      aria-label="Current offer"
      className="relative z-40 bg-berry text-foam"
      suppressHydrationWarning /* the pre-paint script may have set `hidden` for a dismissed offer */
    >
      <div className="mx-auto flex min-h-[52px] max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-0.5 py-1.5 pl-4 pr-12 text-center sm:pl-12">
        <p className="inline-flex flex-wrap items-center justify-center gap-x-1.5 text-[15px] font-bold leading-snug">
          <Icon name="tag" size={17} strokeWidth={2} className="shrink-0" />
          {parts.length === 2 ? (
            <>
              <span>{parts[0].trim()}</span>
              <CopyCode code={offer.code!} />
              {parts[1].trim() && <span>{parts[1].trim()}</span>}
            </>
          ) : (
            <>
              <span>{offer.headline}</span>
              {offer.code && <CopyCode code={offer.code} />}
            </>
          )}
        </p>
        <p className="tabular inline-flex items-center gap-1 text-[13px] font-semibold" title={`Valid until ${formatOfferEnd(offer)}`}>
          <Icon name="clock" size={14} strokeWidth={2} />
          Ends in {formatTimeLeft(endMs - now)}
        </p>
      </div>
      <button type="button" onClick={dismiss} className="icon-btn absolute right-1 top-1/2 -translate-y-1/2 text-foam hover:bg-white/10 active:scale-95" aria-label="Dismiss offer">
        <Icon name="close" size={20} />
      </button>
    </div>
  );
}
