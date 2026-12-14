// /products/[slug]: one template for every product. Pages are generated from whatever JSON files exist in
// content/products, so a new product = a new JSON file (no code change). The page shell is prerendered;
// time-dependent offer UI is streamed per request (step 5) so it can never be stale.
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAllProducts, getProduct, getProductSlugs } from "@/lib/products";
import { formatINR, priceInfo } from "@/lib/offers";
import { themeStyle } from "@/lib/theme";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { AlsoTry, Benefits, Faqs, Hero, HowToServe, IngredientsNutrition, Reviews } from "@/components/product/ProductSections";
import { StickyBuyBar } from "@/components/product/StickyBuyBar";
import { OfferBanner, OfferPriceLine } from "@/components/offer/OfferBanner";
import { AssistantPageContext } from "@/components/assistant/AssistantRoot";
import type { Product } from "@/lib/schema";

export function generateStaticParams() {
  return getProductSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = getProduct((await params).slug);
  if (!product) return { title: "Product not found" };
  return {
    title: { absolute: product.seo.title },
    description: product.seo.description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title: product.seo.title, description: product.seo.description, type: "website" },
  };
}

function productJsonLd(p: Product) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${p.name}, ${p.variant}`,
    description: p.description,
    sku: p.slug,
    brand: { "@type": "Brand", name: "Daily Brew" },
    offers: { "@type": "Offer", price: p.price.toFixed(2), priceCurrency: p.currency, availability: "https://schema.org/InStock" },
    aggregateRating: { "@type": "AggregateRating", ratingValue: p.reviews.average, reviewCount: p.reviews.count, bestRating: 5, worstRating: 1 },
    review: p.reviews.items.map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.name },
      datePublished: r.date,
      name: r.title,
      reviewBody: r.text,
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
    })),
  };
}

export default async function ProductPage({ params, searchParams }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();
  const others = getAllProducts().filter((p) => p.slug !== product.slug);
  const pi = priceInfo(product, null);

  return (
    <div style={themeStyle(product.theme)} className="flex min-h-dvh flex-col" data-product={product.slug}>
      <script
        type="application/ld+json"
        // JSON-LD from our own validated JSON; "<" escaped so content can never close the script tag
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }}
      />
      {/* Offer UI is decided per request (Suspense hole); the rest of the page is the prerendered shell. */}
      <Suspense fallback={null}>
        <OfferBanner searchParams={searchParams} productSlug={product.slug} />
      </Suspense>
      <SiteHeader />
      <main id="main" className="flex-1 pb-24 lg:pb-0">
        <Hero
          product={product}
          offerSlot={
            <Suspense fallback={null}>
              <OfferPriceLine searchParams={searchParams} product={product} />
            </Suspense>
          }
        />
        <Benefits product={product} />
        <IngredientsNutrition product={product} />
        <HowToServe product={product} />
        <Faqs product={product} />
        <Reviews product={product} />
        <AlsoTry others={others} />
      </main>
      <SiteFooter />
      <AssistantPageContext product={{ slug: product.slug, name: product.name, shortName: product.shortName, suggestedQuestions: product.assistant.suggestedQuestions }} />
      <StickyBuyBar slug={product.slug} name={product.name} shortName={product.shortName} priceLabel={formatINR(pi.price)} mrpLabel={formatINR(pi.mrp)} />
    </div>
  );
}
