import type { CSSProperties } from "react";
import type { Product } from "./schema.ts";

/** Product theme -> CSS variables for the page wrapper. Every accent-coloured element reads these, so a
 *  product's JSON alone decides its look (Hazelnut gets warmer, nuttier tones from the same template). */
export function themeStyle(theme: Product["theme"]): CSSProperties {
  return {
    "--accent": theme.accent,
    "--accent-soft": theme.accentSoft,
    "--accent-ink": theme.accentInk,
    "--ink": theme.ink,
  } as CSSProperties;
}
