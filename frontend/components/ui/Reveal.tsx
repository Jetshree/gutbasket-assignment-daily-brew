"use client";
// Fade-up on scroll. Adds data-shown once the element enters the viewport (CSS in globals.css does the rest).
// `index` staggers siblings by 70 ms each. Without JS (or with reduced motion) content is simply visible.
import { useEffect, useRef, type ElementType, type ReactNode, type CSSProperties } from "react";

export function Reveal({
  as: Tag = "div",
  index = 0,
  className = "",
  style,
  children,
  ...rest
}: {
  as?: ElementType;
  index?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
} & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.dataset.shown = "";
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.shown = "";
            io.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={{ ...style, "--i": index } as CSSProperties} {...rest}>
      {children}
    </Tag>
  );
}

/** Calls back once when the element scrolls into view (used for rating bars). */
export function useInView<T extends HTMLElement>(onEnter: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return onEnter();
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        onEnter();
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}
