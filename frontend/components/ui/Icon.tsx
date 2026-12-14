// Hand-drawn 24px line icons (stroke = currentColor). Product JSON refers to them by key (benefits[].icon,
// howToServe[].icon), so the set of keys is the schema's BENEFIT_ICONS + SERVE_ICONS plus UI icons.
import type { SVGProps } from "react";

const PATHS = {
  // benefits
  bolt: <path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11H12l1-8z" />,
  leaf: (
    <>
      <path d="M5 19.5c0-8.5 6-14.5 15-14.5 0 9-6 14.5-14 14.5H5z" />
      <path d="M5 19.5 13 11.5" />
    </>
  ),
  drop: <path d="M12 3s6.5 6.6 6.5 11.2A6.5 6.5 0 0 1 5.5 14.2C5.5 9.6 12 3 12 3z" />,
  nut: (
    <>
      <path d="M12 9c-3.9 0-6.2 2.8-6.2 6.2S8.4 21 12 21s6.2-2.4 6.2-5.8S15.9 9 12 9z" />
      <path d="M5.2 11.2C5.7 6.8 8.6 4.5 12 4.5s6.3 2.3 6.8 6.7c-2-.9-4.3-1.4-6.8-1.4s-4.8.5-6.8 1.4z" />
      <path d="M12 4.5V2.5" />
    </>
  ),
  spoon: (
    <>
      <ellipse cx="15.5" cy="7.5" rx="3.6" ry="4.6" transform="rotate(35 15.5 7.5)" />
      <path d="M13 11 5 20.5" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />,
  star: <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />,
  // how to serve
  shake: (
    <>
      <path d="M10 3h4v2.6l1.6 2.2V20a1 1 0 0 1-1 1H9.4a1 1 0 0 1-1-1V7.8L10 5.6z" />
      <path d="M3.5 8.5l2 .8M3.5 13h2M20.5 8.5l-2 .8M20.5 13h-2" />
    </>
  ),
  snow: <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2" />,
  ice: (
    <>
      <path d="M4.5 8.5 12 4.5l7.5 4v7.5L12 20l-7.5-4z" />
      <path d="m4.5 8.5 7.5 4 7.5-4M12 12.5V20" />
    </>
  ),
  milk: (
    <>
      <path d="M8 3h8v2.5l2.5 3.5V21h-13V9L8 5.5z" />
      <path d="M5.5 9h13M10 14.5h4" />
    </>
  ),
  glass: (
    <>
      <path d="M5.5 4h13L17 20.5H7z" />
      <path d="M6.2 9.5h11.6" />
    </>
  ),
  // UI
  cup: (
    <>
      <path d="M4 10h13v4.5A5.5 5.5 0 0 1 11.5 20h-2A5.5 5.5 0 0 1 4 14.5z" />
      <path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2" />
      <circle cx="9.5" cy="20" r="1.2" />
      <circle cx="17" cy="20" r="1.2" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  send: <path d="M4 12 20 4l-6.5 16-2.5-6.5z M11 13.5 20 4" />,
  sparkle: <path d="M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7z" />,
  verified: (
    <>
      <path d="M12 2.8 19 5.6v5.6c0 4.4-3 8.1-7 9.9-4-1.8-7-5.5-7-9.9V5.6z" />
      <path d="m8.8 12 2.2 2.2 4.4-4.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.2 6.2a1.4 1.4 0 0 1-2 0z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  refresh: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15" />,
  chat: <path d="M5 18.5V6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8.5z" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 24,
  strokeWidth = 1.75,
  title,
  ...rest
}: { name: IconName; size?: number; strokeWidth?: number; title?: string } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      focusable="false"
      {...rest}
    >
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}
