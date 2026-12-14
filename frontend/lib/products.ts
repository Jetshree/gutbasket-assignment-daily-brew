// Server-side loader for /content (repo root, shared with the Python backend). Every file is validated with
// zod; a bad file fails loudly with the file name and the exact field path. Adding a product = adding one JSON file.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { AssistantContentSchema, OffersFileSchema, ProductSchema, type AssistantContent, type Offer, type Product } from "./schema.ts";

export const CONTENT_DIR = process.env.CONTENT_DIR
  ? path.resolve(process.env.CONTENT_DIR)
  : path.resolve(process.cwd(), "..", "content");
const PRODUCTS_DIR = path.join(CONTENT_DIR, "products");

export class ContentError extends Error {
  constructor(file: string, detail: string) {
    super(`Invalid content file ${path.relative(process.cwd(), file)}:\n${detail}`);
    this.name = "ContentError";
  }
}

function readJson(file: string): unknown {
  let raw: string;
  try {
    raw = fs.readFileSync(file, "utf-8");
  } catch (e) {
    throw new ContentError(file, `cannot read file (${(e as Error).message})`);
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    throw new ContentError(file, `not valid JSON (${(e as Error).message})`);
  }
}

function parseWith<T>(schema: z.ZodType<T>, file: string): T {
  const r = schema.safeParse(readJson(file));
  if (!r.success) throw new ContentError(file, z.prettifyError(r.error));
  return r.data;
}

export function loadProductFile(file: string): Product {
  const p = parseWith(ProductSchema, file);
  const expected = path.basename(file, ".json");
  if (p.slug !== expected) throw new ContentError(file, `✖ slug "${p.slug}" must match the file name "${expected}"\n  → at slug`);
  return p;
}

export function getProductSlugs(): string[] {
  if (!fs.existsSync(PRODUCTS_DIR)) throw new ContentError(PRODUCTS_DIR, "products directory not found (set CONTENT_DIR?)");
  return fs
    .readdirSync(PRODUCTS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .sort();
}

export function getAllProducts(): Product[] {
  return getProductSlugs().map((s) => loadProductFile(path.join(PRODUCTS_DIR, `${s}.json`)));
}

export function getProduct(slug: string): Product | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null; // never let a URL segment walk the file system
  const file = path.join(PRODUCTS_DIR, `${slug}.json`);
  return fs.existsSync(file) ? loadProductFile(file) : null;
}

export function getOffers(): Offer[] {
  const file = path.join(CONTENT_DIR, "offers.json");
  if (!fs.existsSync(file)) return [];
  const { offers } = parseWith(OffersFileSchema, file);
  const known = new Set(getProductSlugs());
  for (const o of offers) {
    if (o.appliesTo !== "all") {
      const unknown = o.appliesTo.filter((s) => !known.has(s));
      if (unknown.length) throw new ContentError(file, `✖ offer "${o.id}" applies to unknown product(s): ${unknown.join(", ")}`);
    }
  }
  return offers;
}

export function getAssistantContent(): AssistantContent {
  return parseWith(AssistantContentSchema, path.join(CONTENT_DIR, "assistant.json"));
}

/** Validate everything at once; used by `npm run validate:content` and at build time. */
export function validateAllContent(): { products: Product[]; offers: Offer[]; assistant: AssistantContent } {
  return { products: getAllProducts(), offers: getOffers(), assistant: getAssistantContent() };
}
