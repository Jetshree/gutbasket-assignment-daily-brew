// Living styleguide for the Daily Brew design system: tokens, type, buttons, icons and the themed illustration.
// Internal page (noindex); it reads the same product JSON as the product pages.
import type { Metadata } from "next";
import { getAllProducts } from "@/lib/products";
import { themeStyle } from "@/lib/theme";
import { BottleIllustration, BeanScatter } from "@/components/product/BottleIllustration";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Stars } from "@/components/ui/Stars";
import { Reveal } from "@/components/ui/Reveal";

export const metadata: Metadata = { title: "Styleguide", robots: { index: false } };

const SWATCHES = [
  ["cream", "#F7F1E8", "page background"],
  ["foam", "#FFFDF9", "cards"],
  ["espresso", "#2B1D14", "text, primary buttons"],
  ["roast", "#4A3426", "secondary text"],
  ["muted", "#6E5646", "captions (6.1:1)"],
  ["hairline", "#E8DCCB", "borders"],
  ["caramel", "#C8894B", "Classic accent (fills only)"],
  ["hazel", "#A0703F", "Hazelnut accent (fills only)"],
  ["sage", "#6B8F71", "success fills"],
  ["sage-ink", "#4B6B51", "savings text (5.3:1)"],
  ["berry", "#B4483C", "offers (4.8:1)"],
] as const;

const ICONS: IconName[] = ["bolt", "leaf", "drop", "nut", "spoon", "shake", "snow", "ice", "milk", "glass", "cup", "cart", "copy", "check", "verified", "clock", "tag", "send", "sparkle", "chat"];

export default function Styleguide() {
  const products = getAllProducts();
  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-muted">Daily Brew</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Design system</h1>
      <p className="mt-3 max-w-prose text-roast">Warm, premium, specialty-café. Fraunces for headings, Manrope for UI, tabular numbers for prices.</p>

      <section className="mt-10" aria-labelledby="sg-colour">
        <h2 id="sg-colour" className="text-2xl">Colour</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SWATCHES.map(([name, hex, use], i) => (
            <Reveal as="li" index={i} key={name} className="card overflow-hidden">
              <div className="h-16 border-b border-hairline" style={{ background: hex }} />
              <div className="p-3 text-sm">
                <div className="font-bold">{name}</div>
                <div className="tabular text-muted">{hex}</div>
                <div className="text-muted">{use}</div>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="sg-type">
        <h2 id="sg-type" className="text-2xl">Type &amp; price</h2>
        <div className="card mt-4 space-y-3 p-6">
          <p className="font-display text-4xl">Smooth, bold, never bitter.</p>
          <p className="text-lg text-roast">Body copy is 16px+ Manrope at a comfortable 1.6 line height.</p>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="tabular font-display text-4xl font-semibold">₹540</span>
            <s className="tabular text-muted">₹600</s>
            <span className="shine rounded-full bg-berry px-2.5 py-1 text-sm font-bold text-foam">10% off</span>
            <span className="text-sm font-bold text-sage-ink">You save ₹60</span>
          </div>
          <Stars value={4.6} />
        </div>
      </section>

      <section className="mt-12" aria-labelledby="sg-buttons">
        <h2 id="sg-buttons" className="text-2xl">Buttons &amp; icons</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn btn-primary"><Icon name="cart" size={20} /> Add to cart</button>
          <button className="btn btn-secondary"><Icon name="chat" size={20} /> Ask Brew Buddy</button>
          <button className="btn btn-accent">Accent</button>
          <button className="btn btn-primary" disabled>Disabled</button>
        </div>
        <ul className="mt-5 flex flex-wrap gap-2">
          {ICONS.map((n) => (
            <li key={n} className="card grid h-16 w-16 place-items-center text-roast" title={n}>
              <Icon name={n} />
            </li>
          ))}
        </ul>
        <div className="mt-5 flex items-center gap-3 text-accent" aria-label="Typing indicator">
          {[0, 1, 2].map((i) => (
            <span key={i} className="bean-dot inline-block h-3 w-2 rounded-full bg-roast" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="sg-art">
        <h2 id="sg-art" className="text-2xl">Product theming</h2>
        <p className="mt-1 text-roast">Same template, colours from each product&apos;s JSON <code>theme</code>.</p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {products.map((p) => (
            <div key={p.slug} style={themeStyle(p.theme)} className="card relative overflow-hidden p-5">
              <BeanScatter className="absolute right-3 top-3 w-28 text-accent" />
              <div className="mx-auto aspect-[400/440] w-full max-w-sm">
                <BottleIllustration slug={p.slug} label={p.illustration.label} theme={p.theme} alt={p.illustration.alt} className="h-full w-full" />
              </div>
              <h3 className="mt-2 text-2xl">{p.shortName}</h3>
              <p className="text-accent-ink font-bold">{p.badges.join(" · ")}</p>
              <div className="mt-3 flex gap-2">
                <span className="rounded-full bg-accent-soft px-3 py-1 text-sm font-bold">accent-soft</span>
                <span className="h-7 w-7 rounded-full bg-accent" title="accent (fill only)" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
