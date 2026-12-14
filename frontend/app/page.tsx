// Storefront home: lists every product in content/products (same JSON as the product pages), the site-wide offer
// banner, and Brew Buddy in general-questions mode (no product context on this page).
import Link from "next/link";
import { Suspense } from "react";
import { getAllProducts } from "@/lib/products";
import { formatINR, priceInfo } from "@/lib/offers";
import { getRequestOffer, type SearchParams } from "@/lib/offer-request";
import { themeStyle } from "@/lib/theme";
import type { Product } from "@/lib/schema";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { OfferBanner } from "@/components/offer/OfferBanner";
import { BottleIllustration, BeanScatter } from "@/components/product/BottleIllustration";
import { Stars } from "@/components/ui/Stars";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { OpenAssistantButton } from "@/components/assistant/OpenAssistantButton";

export default function Home({ searchParams }: PageProps<"/">) {
  const products = getAllProducts();
  return (
    <div className="flex min-h-dvh flex-col">
      <Suspense fallback={null}>
        <OfferBanner searchParams={searchParams} />
      </Suspense>
      <SiteHeader />
      <main id="main" className="flex-1">
        <section className="relative mx-auto w-full max-w-6xl overflow-hidden px-5 pb-6 pt-10 sm:px-8 sm:pt-16">
          <BeanScatter className="pointer-events-none absolute -right-8 top-0 w-40 text-accent-ink opacity-70 sm:w-64" />
          <div className="relative">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accent-ink">Daily Brew cold brew</p>
            <h1 className="mt-2 max-w-2xl text-[40px] sm:text-6xl">Slow-steeped for 16 hours. Ready in one pour.</h1>
            <p className="mt-4 max-w-xl text-lg text-roast">100% Arabica cold brew in 200 ml bottles. Pick your mood, or ask Brew Buddy which one suits you.</p>
            <div className="mt-6">
              <OpenAssistantButton />
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 pb-20 pt-6 sm:px-8" aria-labelledby="shop-title">
          <h2 id="shop-title" className="sr-only">
            Shop cold brew
          </h2>
          <ul className="grid gap-5 md:grid-cols-2">
            {products.map((p, i) => (
              <Reveal as="li" index={i} key={p.slug} style={themeStyle(p.theme)}>
                <ProductCard product={p} searchParams={searchParams} />
              </Reveal>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function ProductCard({ product: p, searchParams }: { product: Product; searchParams: SearchParams }) {
  const pi = priceInfo(p, null);
  return (
    <Link href={`/products/${p.slug}`} className="card group flex h-full flex-col overflow-hidden transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-warm-lg">
      <div className="grain relative bg-accent-soft/60">
        <div className="mx-auto h-[260px] w-full max-w-[340px] pt-3">
          <BottleIllustration compact slug={`card-${p.slug}`} label={p.illustration.label} theme={p.theme} alt={p.illustration.alt} className="h-full w-full" />
        </div>
        {p.badges[0] && <span className="absolute left-4 top-4 rounded-full bg-espresso px-3 py-1 text-[13px] font-bold text-foam">{p.badges[0]}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-2xl">{p.shortName}</h3>
        <p className="text-roast">{p.tagline}</p>
        <p className="flex items-center gap-2 text-sm">
          <Stars value={p.reviews.average} size={15} />
          <span className="tabular font-bold">{p.reviews.average.toFixed(1)}</span>
          <span className="text-muted">({p.reviews.count.toLocaleString("en-IN")})</span>
        </p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
          <p className="tabular flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-3xl font-semibold">{formatINR(pi.price)}</span>
            <s className="text-muted">{formatINR(pi.mrp)}</s>
            <Suspense fallback={null}>
              <CardOfferPrice product={p} searchParams={searchParams} />
            </Suspense>
          </p>
          <span className="inline-flex items-center gap-1 font-bold text-accent-ink">
            View <Icon name="arrowRight" size={18} className="transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>
    </Link>
  );
}

async function CardOfferPrice({ product, searchParams }: { product: Product; searchParams: SearchParams }) {
  const { offer } = await getRequestOffer(searchParams, product.slug);
  const pi = priceInfo(product, offer);
  if (!offer || pi.offerPrice === null) return null;
  return <span className="w-full text-[15px] font-bold text-berry">{formatINR(pi.offerPrice)} with {offer.code}</span>;
}
