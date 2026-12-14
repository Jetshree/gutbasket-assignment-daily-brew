// Zod schemas for everything in /content. Types are inferred from these, so the JSON files, the
// page template and the offer logic can never drift apart. Shared by server (validation) and client (types).
import { z } from "zod";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a 6-digit hex colour like #C8894B");
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be kebab-case, e.g. classic-cold-brew");
// An explicit offset is required: "2026-12-01T00:00:00" (no offset) is ambiguous between server and browser time zones.
const isoWithOffset = z.iso.datetime({ offset: true, local: false }).refine((s) => /(?:Z|[+-]\d{2}:\d{2})$/.test(s), {
  message: "must include an explicit timezone offset, e.g. +05:30",
});
const text = z.string().trim().min(1);

export const BENEFIT_ICONS = ["bolt", "leaf", "drop", "nut", "spoon", "heart", "star"] as const;
export const SERVE_ICONS = ["shake", "snow", "ice", "milk", "glass"] as const;

export const ProductSchema = z
  .object({
    slug,
    name: text,
    shortName: text,
    variant: text,
    tagline: text,
    description: text,
    price: z.number().int().positive(),
    mrp: z.number().int().positive(),
    currency: z.literal("INR"),
    illustration: z.object({ label: text.max(10), alt: text }),
    badges: z.array(text).max(4),
    benefits: z.array(z.object({ icon: z.enum(BENEFIT_ICONS), title: text, text })).length(3),
    ingredients: z.object({ items: z.array(text).min(1), note: text.optional() }),
    nutrition: z.array(z.object({ label: text, value: text })).min(1),
    nutritionBasis: text,
    howToServe: z
      .array(z.object({ step: z.number().int().positive(), icon: z.enum(SERVE_ICONS), title: text, text }))
      .min(3)
      .max(4),
    faqs: z.array(z.object({ q: text, a: text })).length(4),
    reviews: z.object({
      average: z.number().min(0).max(5),
      count: z.number().int().nonnegative(),
      distribution: z.object({
        "5": z.number().int().nonnegative(),
        "4": z.number().int().nonnegative(),
        "3": z.number().int().nonnegative(),
        "2": z.number().int().nonnegative(),
        "1": z.number().int().nonnegative(),
      }),
      items: z
        .array(
          z.object({
            name: text,
            city: text,
            rating: z.number().int().min(1).max(5),
            date: z.iso.date(),
            title: text,
            text,
            verified: z.boolean(),
          }),
        )
        .min(4)
        .max(6),
    }),
    theme: z.object({ accent: hex, accentSoft: hex, accentInk: hex, ink: hex }),
    seo: z.object({ title: text, description: text.max(170) }),
    assistant: z.object({ suggestedQuestions: z.array(text).min(3).max(4) }),
  })
  .superRefine((p, ctx) => {
    if (p.price > p.mrp) ctx.addIssue({ code: "custom", path: ["price"], message: `price (${p.price}) is above mrp (${p.mrp})` });
    const d = p.reviews.distribution;
    const sum = d["5"] + d["4"] + d["3"] + d["2"] + d["1"];
    if (sum !== p.reviews.count)
      ctx.addIssue({ code: "custom", path: ["reviews", "count"], message: `count is ${p.reviews.count} but distribution sums to ${sum}` });
    if (sum > 0) {
      const avg = (5 * d["5"] + 4 * d["4"] + 3 * d["3"] + 2 * d["2"] + d["1"]) / sum;
      if (Math.abs(avg - p.reviews.average) > 0.05)
        ctx.addIssue({ code: "custom", path: ["reviews", "average"], message: `average is ${p.reviews.average} but distribution gives ${avg.toFixed(2)}` });
    }
    p.howToServe.forEach((s, i) => {
      if (s.step !== i + 1) ctx.addIssue({ code: "custom", path: ["howToServe", i, "step"], message: `expected step ${i + 1}` });
    });
  });

const offerBase = {
  id: slug,
  headline: text,
  code: z.string().regex(/^[A-Z0-9]{3,20}$/, "must be 3-20 uppercase letters/digits").optional(),
  startDate: isoWithOffset,
  endDate: isoWithOffset,
  appliesTo: z.union([z.literal("all"), z.array(slug).min(1)]).default("all"),
  priority: z.number().int().default(0),
};

export const OfferSchema = z
  .discriminatedUnion("type", [
    z.object({ ...offerBase, type: z.literal("percent_off"), percent: z.number().int().min(1).max(90) }),
    z.object({ ...offerBase, type: z.literal("bxgy"), buy: z.number().int().positive(), get: z.number().int().positive() }),
  ])
  .refine((o) => Date.parse(o.startDate) < Date.parse(o.endDate), { message: "startDate must be before endDate", path: ["endDate"] });

export const OffersFileSchema = z
  .object({ $comment: z.string().optional(), offers: z.array(OfferSchema) })
  .refine((f) => new Set(f.offers.map((o) => o.id)).size === f.offers.length, { message: "offer ids must be unique", path: ["offers"] });

export const AssistantContentSchema = z.object({
  name: text,
  greeting: text,
  intro: text,
  productIntro: text.refine((s) => s.includes("{product}"), { message: 'must contain the "{product}" placeholder' }),
  generalSuggestions: z.array(text).min(2).max(4),
});

export type Product = z.infer<typeof ProductSchema>;
export type AssistantContent = z.infer<typeof AssistantContentSchema>;
export type Offer = z.infer<typeof OfferSchema>;
export type BenefitIcon = (typeof BENEFIT_ICONS)[number];
export type ServeIcon = (typeof SERVE_ICONS)[number];
