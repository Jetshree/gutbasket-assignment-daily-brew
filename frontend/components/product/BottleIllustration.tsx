// Original SVG illustration: a cold-brew bottle in front of its 6-pack carton, with a soft radial glow, ice cubes,
// coffee beans and condensation. Colours come from the product's theme, so each product gets its own look from the
// same artwork. Pure SVG + CSS animation (float, glow, droplet shimmer, cold mist), all disabled by reduced motion.
import type { Product } from "@/lib/schema";

type Props = {
  slug: string;
  label: string; // printed on the bottle, e.g. "CLASSIC"
  theme: Product["theme"];
  alt: string;
  className?: string;
  /** Smaller, static variant for cards ("Also try", chat). */
  compact?: boolean;
};

// Bottle silhouette: neck -> shoulders -> body with rounded base.
const BOTTLE = "M184 112 C184 132 152 142 152 168 V392 a18 18 0 0 0 18 18 h60 a18 18 0 0 0 18 -18 V168 C248 142 216 132 216 112 Z";
const DROPLETS: [number, number, number][] = [
  [166, 186, 3.2], [236, 204, 2.6], [172, 362, 2.8], [232, 372, 3.4], [160, 236, 2.2], [240, 250, 2.4], [168, 392, 2],
];

export function BottleIllustration({ slug, label, theme, alt, className = "", compact = false }: Props) {
  const id = (s: string) => `${slug}-${s}`;
  // Fraunces bold caps are ~0.68em wide; keep the word inside the 96px label with some margin.
  const labelSize = Math.min(22, 82 / (0.68 * label.length));
  const anim = !compact;

  return (
    <svg viewBox="0 0 400 440" role="img" aria-label={alt} className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id={id("glow")} cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor={theme.accent} stopOpacity="0.75" />
          <stop offset="50%" stopColor={theme.accentSoft} stopOpacity="0.95" />
          <stop offset="100%" stopColor={theme.accentSoft} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("liquid")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1c110a" />
          <stop offset="45%" stopColor="#3d2517" />
          <stop offset="100%" stopColor="#170e08" />
        </linearGradient>
        <linearGradient id={id("carton")} x1="0" y1="0" x2="0" y2="1">
          {/* kraft-paper carton in the product's accent, so the dark bottle stands out and each product reads differently */}
          <stop offset="0%" stopColor={theme.accent} />
          <stop offset="100%" stopColor={theme.accentInk} />
        </linearGradient>
        <linearGradient id={id("cap")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={theme.accentInk} />
          <stop offset="50%" stopColor={theme.accent} />
          <stop offset="100%" stopColor={theme.accentInk} />
        </linearGradient>
        <linearGradient id={id("ice")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#dfeaf0" stopOpacity="0.7" />
        </linearGradient>
        <clipPath id={id("bottle")}>
          <path d={BOTTLE} />
        </clipPath>
      </defs>

      {/* soft radial glow */}
      <circle cx="200" cy="250" r="190" fill={`url(#${id("glow")})`} className={anim ? "animate-glow" : undefined} />

      {/* background beans */}
      <Bean x={58} y={132} r={-30} fill={theme.accentInk} o={0.35} />
      <Bean x={346} y={104} r={25} fill={theme.accentInk} o={0.3} />
      <Bean x={352} y={300} r={60} fill={theme.accentInk} o={0.22} s={0.8} />

      {/* ground shadow (stays put while the pack floats) */}
      <ellipse cx="200" cy="424" rx="140" ry="10" fill={theme.ink} opacity="0.16" />

      <g className={anim ? "animate-float" : undefined} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        {/* 6-pack carton (behind), with two bottle caps peeking out */}
        <g>
          <rect x="88" y="168" width="34" height="34" rx="6" fill={`url(#${id("cap")})`} />
          <rect x="278" y="168" width="34" height="34" rx="6" fill={`url(#${id("cap")})`} />
          <path d="M70 206 h260 a12 12 0 0 1 12 12 v178 a14 14 0 0 1 -14 14 H72 a14 14 0 0 1 -14 -14 V218 a12 12 0 0 1 12 -12z" fill={`url(#${id("carton")})`} />
          <rect x="58" y="246" width="284" height="10" fill={theme.ink} opacity="0.85" />
          {/* carton copy sits only in the ~94px visible either side of the front bottle (x 58-152 and 248-342) */}
          <text x="78" y="306" fontFamily="var(--font-fraunces), Georgia, serif" fontSize="30" fontWeight="700" fill={theme.ink}>
            6×
          </text>
          <text x="80" y="324" fontFamily="var(--font-manrope), sans-serif" fontSize="9" fontWeight="800" letterSpacing="1.6" fill={theme.ink} opacity="0.8">
            200 ML
          </text>
          {["SLOW", "STEEPED", "16 HRS"].map((t, i) => (
            <text key={t} x="326" y={290 + i * 14} textAnchor="end" fontFamily="var(--font-manrope), sans-serif" fontSize="9" fontWeight="800" letterSpacing="1.6" fill={theme.ink} opacity="0.8">
              {t}
            </text>
          ))}
          {/* carton highlight */}
          <path d="M70 212 h260" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="2" />
        </g>

        {/* front bottle */}
        <g>
          {/* glass + liquid */}
          <path d={BOTTLE} fill={`url(#${id("liquid")})`} />
          <g clipPath={`url(#${id("bottle")})`}>
            <rect x="140" y="104" width="120" height="30" fill="#5b3a26" opacity="0.55" />
            {/* glass reflection */}
            <rect x="164" y="120" width="10" height="290" rx="5" fill="#ffffff" opacity="0.16" />
            <rect x="178" y="150" width="4" height="250" rx="2" fill="#ffffff" opacity="0.08" />
          </g>
          {/* neck + cap */}
          <rect x="184" y="84" width="32" height="30" fill="#2a1a10" />
          <rect x="178" y="54" width="44" height="34" rx="7" fill={`url(#${id("cap")})`} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={183 + i * 7} y="58" width="2" height="26" rx="1" fill={theme.ink} opacity="0.18" />
          ))}

          {/* label */}
          <rect x="152" y="222" width="96" height="124" fill="#fffdf9" />
          <rect x="152" y="222" width="96" height="8" fill={theme.accent} />
          <rect x="152" y="338" width="96" height="8" fill={theme.accent} />
          <text x="200" y="252" textAnchor="middle" fontFamily="var(--font-manrope), sans-serif" fontSize="8.5" fontWeight="800" letterSpacing="2.6" fill={theme.ink}>
            DAILY BREW
          </text>
          <path d="M184 260 h32" stroke={theme.accent} strokeWidth="1.2" />
          <text x="200" y="290" textAnchor="middle" fontFamily="var(--font-fraunces), Georgia, serif" fontSize={labelSize} fontWeight="700" fill={theme.accentInk}>
            {label}
          </text>
          <text x="200" y="309" textAnchor="middle" fontFamily="var(--font-manrope), sans-serif" fontSize="8.5" fontWeight="700" letterSpacing="2.4" fill={theme.ink}>
            COLD BREW
          </text>
          <text x="200" y="327" textAnchor="middle" fontFamily="var(--font-manrope), sans-serif" fontSize="7.5" fontWeight="600" letterSpacing="1.2" fill={theme.ink} opacity="0.7">
            200 ML · ARABICA
          </text>

          {/* condensation droplets */}
          {DROPLETS.map(([x, y, r], i) => (
            <ellipse
              key={i}
              cx={x}
              cy={y}
              rx={r * 0.8}
              ry={r}
              fill="#ffffff"
              opacity="0.55"
              className={anim ? "animate-droplet" : undefined}
              style={anim ? { animationDelay: `${i * 0.45}s` } : undefined}
            />
          ))}
        </g>
      </g>

      {/* cold mist wisps above the cap */}
      {anim && (
        <g stroke={theme.accentSoft} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M188 40 c-6 -8 6 -12 0 -22" className="animate-steam" />
          <path d="M210 44 c-6 -8 6 -12 0 -22" className="animate-steam" style={{ animationDelay: "0.9s" }} />
        </g>
      )}

      {/* ice cubes in front */}
      <Ice x={96} y={378} r={-14} fill={`url(#${id("ice")})`} />
      <Ice x={276} y={384} r={12} fill={`url(#${id("ice")})`} s={0.85} />
      <Bean x={136} y={422} r={-50} fill={theme.ink} o={0.9} s={0.9} />
      <Bean x={300} y={428} r={20} fill={theme.ink} o={0.85} s={0.75} />
    </svg>
  );
}

function Bean({ x, y, r, fill, o = 1, s = 1 }: { x: number; y: number; r: number; fill: string; o?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} opacity={o}>
      <ellipse rx="11" ry="15" fill={fill} />
      <path d="M0 -13 C-5 -5 5 5 0 13" stroke="#fffdf9" strokeOpacity="0.45" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Ice({ x, y, r, fill, s = 1 }: { x: number; y: number; r: number; fill: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <rect x="-20" y="-20" width="40" height="40" rx="9" fill={fill} stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.5" />
      <path d="M-11 -12 h12" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
    </g>
  );
}

/** Decorative scattered beans for section backgrounds. */
export function BeanScatter({ className = "", color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      <Bean x={24} y={30} r={-30} fill={color} o={0.5} s={0.7} />
      <Bean x={92} y={86} r={40} fill={color} o={0.35} s={0.6} />
      <Bean x={170} y={36} r={10} fill={color} o={0.45} s={0.55} />
    </svg>
  );
}
