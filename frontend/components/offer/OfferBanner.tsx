// Server side of the offer banner. Render inside <Suspense>: it evaluates the offer per request (lib/offer-request).
import { IST, formatINR, formatOfferEnd, priceInfo } from "@/lib/offers";
import { getRequestOffer, type SearchParams } from "@/lib/offer-request";
import type { Product } from "@/lib/schema";
import { Icon } from "@/components/ui/Icon";
import { OfferBannerClient } from "./OfferBannerClient";
import { DISMISS_KEY, bannerId } from "./ids";
import { OfferPriceLineClient } from "./OfferPriceLineClient";
import { OfferRefresher } from "./useOfferClock";

export async function OfferBanner({ searchParams, productSlug = null }: { searchParams: SearchParams; productSlug?: string | null }) {
  const { offer, nowMs, nextChangeMs, preview } = await getRequestOffer(searchParams, productSlug);
  return (
    <>
      {preview ? <PreviewNotice iso={preview.iso} hasOffer={!!offer} /> : <OfferRefresher nowMs={nowMs} nextChangeMs={nextChangeMs} />}
      {offer && (
        <>
          <OfferBannerClient offer={offer} nowMs={nowMs} />
          {/* Runs during HTML parsing, before first paint: a banner dismissed earlier this session never flashes. */}
          <script
            dangerouslySetInnerHTML={{
              __html: `try{if(sessionStorage.getItem(${JSON.stringify(DISMISS_KEY)})===${JSON.stringify(offer.id)}){var b=document.getElementById(${JSON.stringify(bannerId(offer.id))});if(b)b.hidden=true}}catch(e){}`,
            }}
          />
        </>
      )}
    </>
  );
}

function PreviewNotice({ iso, hasOffer }: { iso: string; hasOffer: boolean }) {
  return (
    <div className="border-b border-dashed border-roast/40 bg-accent-soft px-4 py-1.5 text-center text-[13px] font-semibold text-espresso" role="status">
      Preview mode: offers as of{" "}
      <time dateTime={iso} className="tabular font-bold">
        {new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso))} IST
      </time>
      {hasOffer ? "" : " · no active offer"}
    </div>
  );
}

/** "₹459 with BREW15" under the price when a percent-off offer applies; "Buy 2, get 1 free" for bxgy. */
export async function OfferPriceLine({ searchParams, product }: { searchParams: SearchParams; product: Product }) {
  const { offer, nowMs } = await getRequestOffer(searchParams, product.slug);
  if (!offer) return null;
  const pi = priceInfo(product, offer);
  const text =
    offer.type === "percent_off" && pi.offerPrice !== null
      ? { strong: `${formatINR(pi.offerPrice)} with ${offer.code ?? `${offer.percent}% off`}`, sub: `Extra ${offer.percent}% off at checkout` }
      : { strong: offer.headline, sub: "Applied automatically at checkout" };
  return (
    <OfferPriceLineClient endMs={Date.parse(offer.endDate)} nowMs={nowMs}>
      <div className="shine inline-flex items-center gap-2.5 rounded-2xl border border-berry/25 bg-berry-soft px-3.5 py-2 text-berry-ink">
        <Icon name="tag" size={18} strokeWidth={2} className="shrink-0" />
        <span>
          <span className="tabular block text-[17px] font-extrabold leading-tight">{text.strong}</span>
          <span className="block text-[13px] font-semibold text-espresso/80">
            {text.sub} · until {formatOfferEnd(offer)}
          </span>
        </span>
      </div>
    </OfferPriceLineClient>
  );
}
