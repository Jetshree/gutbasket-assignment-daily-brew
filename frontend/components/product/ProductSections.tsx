// Product page sections (server components). Every word of product copy comes from the product JSON; the only
// text here is product-agnostic template chrome (section labels, "verified buyer").
import Link from "next/link";
import type { ReactNode } from "react";
import type { Product } from "@/lib/schema";
import { formatINR, priceInfo } from "@/lib/offers";
import { themeStyle } from "@/lib/theme";
import { Icon } from "@/components/ui/Icon";
import { Stars } from "@/components/ui/Stars";
import { Reveal } from "@/components/ui/Reveal";
import { BottleIllustration, BeanScatter } from "./BottleIllustration";
import { BuyBox } from "./BuyBox";
import { FaqAccordion } from "./FaqAccordion";
import { RatingBars } from "./RatingBars";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-11-28" -> "28 Nov 2026" without Date parsing (no timezone shift between server and browser). */
const formatDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

function SectionHeading({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 sm:mb-7">
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accent-ink">{eyebrow}</p>
      <h2 id={id} className="mt-1.5 text-[28px] sm:text-4xl">
        {title}
      </h2>
      {children}
    </div>
  );
}

const NUMBER_WORDS: Record<number, string> = { 3: "Three", 4: "Four" };
const section = "mx-auto w-full max-w-6xl px-5 sm:px-8";

// ───────────────────────── hero ─────────────────────────
export function PriceBlock({ product, offerSlot }: { product: Product; offerSlot?: ReactNode }) {
  const pi = priceInfo(product, null);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="tabular font-display text-[40px] font-semibold leading-none" aria-label={`Price ${formatINR(pi.price)}`}>
          {formatINR(pi.price)}
        </span>
        <s className="tabular text-lg text-muted" aria-label={`MRP ${formatINR(pi.mrp)}`}>
          {formatINR(pi.mrp)}
        </s>
        {pi.percentOff > 0 && <span className="shine tabular rounded-full bg-berry px-2.5 py-1 text-sm font-bold text-foam">{pi.percentOff}% off</span>}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 text-[15px]">
        {pi.savings > 0 && <span className="tabular font-bold text-sage-ink">You save {formatINR(pi.savings)}</span>}
        <span className="text-muted">Inclusive of all taxes</span>
      </p>
      {offerSlot}
    </div>
  );
}

export function Hero({ product, offerSlot }: { product: Product; offerSlot?: ReactNode }) {
  const r = product.reviews;
  return (
    <section className={`${section} grid gap-6 pt-4 sm:pt-6 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-14 lg:pt-10`} aria-labelledby="product-title">
      <div className="lg:sticky lg:top-6">
        <div className="grain relative overflow-hidden rounded-[28px] border border-hairline bg-accent-soft/55 shadow-warm">
          <BeanScatter className="absolute -left-4 top-6 w-32 text-accent-ink" />
          <div className="relative mx-auto h-[250px] w-full max-w-[460px] px-4 pt-3 sm:h-auto sm:aspect-[400/440] sm:pt-4">
            <BottleIllustration slug={product.slug} label={product.illustration.label} theme={product.theme} alt={product.illustration.alt} className="h-full w-full" />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:gap-5">
        {product.badges.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Highlights">
            {product.badges.map((b, i) => (
              <li key={b} className={`rounded-full px-3 py-1 text-[13px] font-bold ${i === 0 ? "bg-espresso text-foam" : "border border-hairline bg-foam text-roast"}`}>
                {b}
              </li>
            ))}
          </ul>
        )}
        <div>
          <h1 id="product-title" className="text-[34px] sm:text-5xl">
            {product.name}
          </h1>
          <p className="mt-1.5 text-lg font-semibold text-roast">{product.variant}</p>
        </div>
        <a href="#reviews" className="group inline-flex min-h-11 w-fit items-center gap-2 rounded-lg">
          <Stars value={r.average} />
          <span className="tabular font-bold">{r.average.toFixed(1)}</span>
          <span className="text-muted underline-offset-4 group-hover:underline">{r.count.toLocaleString("en-IN")} reviews</span>
        </a>
        <PriceBlock product={product} offerSlot={offerSlot} />
        <BuyBox slug={product.slug} name={product.name} shortName={product.shortName} />
        <div className="space-y-2 border-t border-hairline pt-5">
          <p className="font-display text-xl italic leading-snug">{product.tagline}</p>
          <p className="text-roast">{product.description}</p>
        </div>
      </div>
    </section>
  );
}

// ───────────────────────── benefits ─────────────────────────
export function Benefits({ product }: { product: Product }) {
  return (
    <section className={`${section} pt-16 sm:pt-20`} aria-labelledby="benefits-title">
      <SectionHeading id="benefits-title" eyebrow="Why it works" title="Made for your everyday" />
      {/* mobile: horizontal snap carousel (bleeds to the screen edge); desktop: 3-column grid */}
      <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
        {product.benefits.map((b, i) => (
          <Reveal as="li" index={i} key={b.title} className="card w-[78%] shrink-0 snap-start p-6 sm:w-[46%] lg:w-auto">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
              <Icon name={b.icon} size={26} />
            </span>
            <h3 className="mt-4 text-xl">{b.title}</h3>
            <p className="mt-1.5 text-roast">{b.text}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

// ───────────────────────── ingredients + nutrition ─────────────────────────
export function IngredientsNutrition({ product }: { product: Product }) {
  return (
    <section className={`${section} pt-16 sm:pt-20`} aria-labelledby="ingredients-title">
      <SectionHeading id="ingredients-title" eyebrow="What's inside" title="Short list. Nothing to hide." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Reveal className="card p-6">
          <h3 className="text-xl">Ingredients</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {product.ingredients.items.map((x) => (
              <li key={x} className="rounded-full border border-hairline bg-cream px-3.5 py-1.5 font-semibold">
                {x}
              </li>
            ))}
          </ul>
          {product.ingredients.note && (
            <p className="mt-5 flex gap-2.5 rounded-2xl bg-sage-soft p-4 text-[15px] text-espresso">
              <Icon name="leaf" size={20} className="mt-0.5 shrink-0 text-sage-ink" />
              <span>{product.ingredients.note}</span>
            </p>
          )}
        </Reveal>
        <Reveal index={1} className="card p-6">
          <table className="w-full text-left">
            <caption className="text-left">
              <span className="font-display text-xl font-semibold">Nutrition</span>
              <span className="ml-2 text-muted">{product.nutritionBasis}</span>
            </caption>
            <tbody className="divide-y divide-hairline">
              {product.nutrition.map((n) => (
                <tr key={n.label}>
                  <th scope="row" className="py-3 font-semibold text-roast">
                    {n.label}
                  </th>
                  <td className="tabular py-3 text-right font-bold">{n.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </div>
    </section>
  );
}

// ───────────────────────── how to serve ─────────────────────────
export function HowToServe({ product }: { product: Product }) {
  return (
    <section className="mt-16 bg-espresso py-14 text-cream sm:mt-20 sm:py-20" aria-labelledby="serve-title">
      <div className={section}>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accent-soft">How to serve</p>
        <h2 id="serve-title" className="mt-1.5 text-[28px] sm:text-4xl">
          {NUMBER_WORDS[product.howToServe.length] ?? product.howToServe.length} steps to a perfect glass
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {product.howToServe.map((s, i) => (
            <Reveal as="li" index={i} key={s.step} className="relative rounded-[22px] border border-roast bg-[#3a281c] p-6">
              <div className="flex items-center justify-between">
                <span className="tabular grid h-10 w-10 place-items-center rounded-full bg-accent-soft font-display text-lg font-bold text-espresso" aria-hidden="true">
                  {s.step}
                </span>
                <Icon name={s.icon} size={28} className="text-accent-soft" />
              </div>
              <h3 className="mt-4 text-xl text-foam">
                <span className="sr-only">Step {s.step}: </span>
                {s.title}
              </h3>
              <p className="mt-1.5 text-[#e8dccb]">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ───────────────────────── FAQ ─────────────────────────
export function Faqs({ product }: { product: Product }) {
  return (
    <section className={`${section} pt-16 sm:pt-20`} aria-labelledby="faq-title">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr] lg:gap-12">
        <SectionHeading id="faq-title" eyebrow="Good questions" title="Frequently asked">
          <p className="mt-3 text-roast">Still curious? Brew Buddy knows this {product.shortName.toLowerCase()} inside out.</p>
        </SectionHeading>
        <Reveal>
          <FaqAccordion faqs={product.faqs} productSlug={product.slug} />
        </Reveal>
      </div>
    </section>
  );
}

// ───────────────────────── reviews ─────────────────────────
export function Reviews({ product }: { product: Product }) {
  const r = product.reviews;
  return (
    <section id="reviews" className={`${section} scroll-mt-6 pt-16 sm:pt-20`} aria-labelledby="reviews-title">
      <SectionHeading id="reviews-title" eyebrow="Reviews" title="Loved by early risers" />
      <div className="grid gap-5 lg:grid-cols-[minmax(280px,1fr)_2fr]">
        <Reveal className="card h-fit p-6">
          <div className="flex items-end gap-3">
            <span className="tabular font-display text-6xl font-semibold leading-none">{r.average.toFixed(1)}</span>
            <span className="pb-1 text-muted">out of 5</span>
          </div>
          <Stars value={r.average} size={22} className="mt-3" />
          <p className="mt-2 text-roast">
            Based on <span className="tabular font-bold">{r.count.toLocaleString("en-IN")}</span> reviews
          </p>
          <div className="mt-5">
            <RatingBars distribution={r.distribution} count={r.count} />
          </div>
        </Reveal>
        <ul className="grid gap-4 sm:grid-cols-2">
          {r.items.map((rv, i) => (
            <Reveal as="li" index={i} key={`${rv.name}-${rv.date}`} className="card flex flex-col p-5">
              <div className="flex items-center justify-between gap-3">
                <Stars value={rv.rating} size={16} />
                <time dateTime={rv.date} className="text-sm text-muted">
                  {formatDay(rv.date)}
                </time>
              </div>
              <h3 className="mt-3 font-sans text-[17px] font-bold">{rv.title}</h3>
              <p className="mt-1.5 flex-1 text-roast">{rv.text}</p>
              <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-bold">{rv.name}</span>
                <span className="text-muted">· {rv.city}</span>
                {rv.verified && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 font-bold text-sage-ink">
                    <Icon name="verified" size={14} strokeWidth={2} /> Verified buyer
                  </span>
                )}
              </p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ───────────────────────── also try ─────────────────────────
export function AlsoTry({ others }: { others: Product[] }) {
  if (others.length === 0) return null;
  return (
    <section className={`${section} pt-16 pb-16 sm:pt-20 sm:pb-24`} aria-labelledby="also-title">
      <SectionHeading id="also-title" eyebrow="Also try" title="Same slow brew, different mood" />
      <ul className="grid gap-4 sm:grid-cols-2">
        {others.map((o, i) => {
          const pi = priceInfo(o, null);
          return (
            <Reveal as="li" index={i} key={o.slug} style={themeStyle(o.theme)}>
              <Link
                href={`/products/${o.slug}`}
                className="card group flex items-center gap-4 overflow-hidden p-4 pr-5 transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-warm"
              >
                <span className="grid h-28 w-24 shrink-0 place-items-center rounded-2xl bg-accent-soft">
                  <BottleIllustration compact slug={`also-${o.slug}`} label={o.illustration.label} theme={o.theme} alt="" className="h-full w-full" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-semibold">{o.shortName}</span>
                  <span className="mt-0.5 block text-[15px] text-roast">{o.tagline}</span>
                  <span className="tabular mt-2 flex items-baseline gap-2">
                    <span className="font-bold">{formatINR(pi.price)}</span>
                    <s className="text-sm text-muted">{formatINR(pi.mrp)}</s>
                  </span>
                </span>
                <Icon name="arrowRight" className="shrink-0 text-accent-ink transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          );
        })}
      </ul>
    </section>
  );
}
