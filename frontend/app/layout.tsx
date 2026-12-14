import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import { CartProvider } from "@/components/cart/CartProvider";
import { AssistantRoot } from "@/components/assistant/AssistantRoot";
import { getAssistantContent } from "@/lib/products";
import "./globals.css";

// Self-hosted by next/font (no request to Google at runtime). Variable fonts, so one file each.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Daily Brew · Cold brew, slow-steeped", template: "%s · Daily Brew" },
  description: "Slow-steeped Arabica cold brew from Daily Brew, ready to pour. Ask Brew Buddy anything about our coffee.",
};

export const viewport: Viewport = {
  themeColor: "#F7F1E8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${fraunces.variable} ${manrope.variable} antialiased`}>
      <body className="min-h-dvh flex flex-col">
        <CartProvider>
          {children}
          {/* Brew Buddy lives in the layout so the conversation survives navigation between pages */}
          <AssistantRoot content={getAssistantContent()} />
        </CartProvider>
      </body>
    </html>
  );
}
