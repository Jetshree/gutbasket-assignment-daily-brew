// Validates every file in /content against the zod schemas and prints what the offer logic resolves to.
// Run: npm run validate:content   (also runs before `npm run build`). Exits 1 on any invalid file.
// Optional: npm run validate:content -- 2027-01-12T10:00:00+05:30   to see offers at another moment.
import { validateAllContent, CONTENT_DIR } from "../lib/products.ts";
import { formatINR, formatOfferEnd, getActiveOffer, parsePreviewDate, priceInfo } from "../lib/offers.ts";

try {
  const { products, offers } = validateAllContent();
  const at = parsePreviewDate(process.argv[2]) ?? new Date();
  console.log(`✔ content OK (${CONTENT_DIR}): ${products.length} products, ${offers.length} offers`);
  console.log(`  offers evaluated at ${at.toISOString()}`);
  for (const p of products) {
    const offer = getActiveOffer(offers, at, p.slug);
    const pi = priceInfo(p, offer);
    const offerTxt = offer
      ? `${offer.id} (${offer.headline}, ends ${formatOfferEnd(offer)})${pi.offerPrice !== null ? ` → ${formatINR(pi.offerPrice)}` : ""}`
      : "none";
    console.log(`  • ${p.slug}: ${formatINR(pi.price)} (MRP ${formatINR(pi.mrp)}, ${pi.percentOff}% off, save ${formatINR(pi.savings)}) · offer: ${offerTxt}`);
  }
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exit(1);
}
