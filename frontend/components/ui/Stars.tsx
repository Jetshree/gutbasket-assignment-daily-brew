// Star rating with fractional fill (4.6 -> 4 full stars + 60% of the fifth). Decorative; the label carries the value.
const STAR = "M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.86l-5.5 2.89 1.05-6.12L3.1 9.3l6.15-.9z";

export function Stars({ value, size = 18, className = "" }: { value: number; size?: number; className?: string }) {
  const pct = Math.max(0, Math.min(1, value / 5)) * 100;
  return (
    <span
      role="img"
      aria-label={`Rated ${value.toFixed(1)} out of 5`}
      className={`relative inline-flex shrink-0 ${className}`}
      style={{ height: size }}
    >
      <Row size={size} className="text-hairline" />
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${pct}%` }}>
        <Row size={size} className="text-accent" />
      </span>
    </span>
  );
}

function Row({ size, className }: { size: number; className: string }) {
  return (
    <span className={`inline-flex gap-0.5 ${className}`} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className="shrink-0">
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}
