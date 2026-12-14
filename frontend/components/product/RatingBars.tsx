"use client";
import { useState } from "react";
import { useInView } from "@/components/ui/Reveal";

/** Star distribution bars (5 -> 1) that fill when scrolled into view. */
export function RatingBars({ distribution, count }: { distribution: Record<"1" | "2" | "3" | "4" | "5", number>; count: number }) {
  const [filled, setFilled] = useState(false);
  const ref = useInView<HTMLUListElement>(() => setFilled(true));
  return (
    <ul ref={ref} className="space-y-2" aria-label="Rating distribution">
      {(["5", "4", "3", "2", "1"] as const).map((star, i) => {
        const n = distribution[star];
        const pct = count ? Math.round((n / count) * 100) : 0;
        return (
          <li key={star} className="flex items-center gap-3 text-sm">
            <span className="tabular w-7 shrink-0 font-bold text-roast">{star}★</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-hairline" aria-hidden="true">
              <span
                className="block h-full rounded-full bg-accent transition-[width] duration-1000"
                style={{ width: filled ? `${pct}%` : "0%", transitionDelay: `${i * 90}ms`, transitionTimingFunction: "var(--ease-out)" }}
              />
            </span>
            <span className="tabular w-10 shrink-0 text-right text-muted">{pct}%</span>
            <span className="sr-only">{`${n.toLocaleString("en-IN")} reviews gave ${star} stars`}</span>
          </li>
        );
      })}
    </ul>
  );
}
