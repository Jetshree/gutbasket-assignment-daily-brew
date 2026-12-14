"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

/** Tap-to-copy coupon chip with "Copied!" feedback (announced to screen readers). */
export function CopyCode({ code, tone = "onBerry", className = "" }: { code: string; tone?: "onBerry" | "onLight"; className?: string }) {
  const [copied, setCopied] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback for insecure contexts / older browsers
      const ta = Object.assign(document.createElement("textarea"), { value: code });
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch {}
      ta.remove();
    }
    setCopied(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setCopied(false), 1800);
  }

  const styles =
    tone === "onBerry"
      ? "border-foam/70 bg-foam text-berry hover:bg-white"
      : "border-berry/40 bg-berry-soft text-berry-ink hover:bg-[#f2d5cf]";

  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dashed px-2.5 font-mono text-[14px] font-bold tracking-wider transition-[transform,background-color] active:scale-95 ${styles} ${className}`}
      aria-label={copied ? `Code ${code} copied` : `Copy code ${code}`}
    >
      <span className="relative before:absolute before:-inset-x-3 before:-inset-y-3 before:content-['']">{code}</span>
      <Icon name={copied ? "check" : "copy"} size={15} strokeWidth={2.2} />
      <span className="sr-only" aria-live="polite">{copied ? "Copied!" : ""}</span>
      {copied && (
        <span aria-hidden="true" className="font-sans text-[12px] tracking-normal">
          Copied!
        </span>
      )}
    </button>
  );
}
