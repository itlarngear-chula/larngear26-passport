import type { CSSProperties, ReactNode } from "react";
import { WRAP_FONT } from "./wrap-fonts";

/**
 * Splits Thai copy into display lines: at explicit newlines when present,
 * otherwise at spaces (Thai only uses spaces between phrases).
 */
export function splitLines(
  text: string | undefined,
  fallback: Array<string>,
): Array<string> {
  if (!text?.trim()) return fallback;
  const separator = text.includes("\n") ? /\n/ : /\s+/;
  return text
    .split(separator)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Entrance delay style for `wr-pop-up` / `wr-rise-in` / `wr-fade-in` elements. */
export function enter(delaySeconds: number): CSSProperties {
  return { animationDelay: `${delaySeconds}s` };
}

/**
 * Reveals absolutely positioned children (which may have their own transforms
 * or looping animations) by fading and lifting them in after `delay` seconds.
 * The layer covers the whole artboard so children keep their `left`/`right`/
 * `top`/`bottom` coordinates; it ignores clicks itself, its children do not.
 */
export function Reveal({
  delay,
  fadeOnly = false,
  children,
}: {
  delay: number;
  fadeOnly?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`wr-reveal ${fadeOnly ? "wr-fade-in" : "wr-rise-in"}`}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        ...enter(delay),
      }}
    >
      {children}
    </div>
  );
}

/** Big serif numerals ("4", "14", "7,890") used across the Wrap design. */
export const BODONI_NUMERAL: CSSProperties = {
  fontFamily: WRAP_FONT.bodoni,
  fontWeight: 900,
  fontOpticalSizing: "none",
  fontVariationSettings: "'opsz' 11",
};

const SPARKLE_PATH =
  "M50 0C54 34 66 46 100 50C66 54 54 66 50 100C46 66 34 54 0 50C34 46 46 34 50 0Z";
const STAR_POINTS =
  "50.0,14.0 61.2,38.6 88.0,41.6 68.1,59.9 73.5,86.4 50.0,73.0 26.5,86.4 31.9,59.9 12.0,41.6 38.8,38.6";
const HEART_PATH =
  "M50 90C22 70 4 54 4 33C4 18 15 8 28 8C38 8 46 14 50 23C54 14 62 8 72 8C85 8 96 18 96 33C96 54 78 70 50 90Z";

interface GlowProps {
  left: number;
  top: number;
  size: number;
  color: string;
  opacity: number;
}

/** Soft blurred color blob behind a slide. */
export function Glow({ left, top, size, color, opacity }: GlowProps) {
  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        left,
        top,
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
        opacity,
        filter: "blur(70px)",
      }}
    />
  );
}

/** Deterministic pseudo-random numbers so server and client render alike. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** How far the stars reach past each side of the artboard, in design px. */
const STARFIELD_BLEED = 120;

const starfieldCache = new Map<string, string>();

function starfieldShadow(seed: number, count: number): string {
  const key = `${seed}:${count}`;
  const cached = starfieldCache.get(key);
  if (cached) return cached;
  const random = seededRandom(seed);
  const spreads = ["0", "0.5px", "1px"];
  const dots: Array<string> = [];
  for (let i = 0; i < count; i += 1) {
    const x = Math.round(random() * 400);
    const y = Math.round(random() * 870);
    const spread = spreads[Math.floor(random() * spreads.length)];
    const alpha = (0.3 + random() * 0.65).toFixed(2);
    dots.push(`${x}px ${y}px 0 ${spread} rgba(254,255,237,${alpha})`);
  }
  // As dense beside the artboard, for the room at the sides on short phones.
  const sideDots = Math.round((count * 2 * STARFIELD_BLEED) / 400);
  for (let i = 0; i < sideDots; i += 1) {
    const offset = Math.round(random() * STARFIELD_BLEED);
    const x = i % 2 === 0 ? -offset : 400 + offset;
    const y = Math.round(random() * 870);
    const alpha = (0.3 + random() * 0.65).toFixed(2);
    dots.push(`${x}px ${y}px 0 0 rgba(254,255,237,${alpha})`);
  }
  const shadow = dots.join(",");
  starfieldCache.set(key, shadow);
  return shadow;
}

/** Field of tiny cream stars covering the artboard and the room beside it. */
export function Starfield({
  seed,
  count = 48,
}: {
  seed: number;
  count?: number;
}) {
  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 1.5,
        height: 1.5,
        borderRadius: "50%",
        boxShadow: starfieldShadow(seed, count),
      }}
    />
  );
}

interface ShapeProps {
  left: number;
  top: number;
  size: number;
  color: string;
  /** Glow radius in px; 0 turns the glow off. */
  glow?: number;
  className?: string;
  delay?: number;
  style?: CSSProperties;
}

/** Four-point sparkle star, the signature shape of the design. */
export function Sparkle({
  left,
  top,
  size,
  color,
  glow = Math.round(size / 3),
  className = "wr-twinkle",
  delay,
  style,
}: ShapeProps) {
  return (
    <svg
      aria-hidden
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        position: "absolute",
        left,
        top,
        filter: glow ? `drop-shadow(0 0 ${glow}px ${color})` : undefined,
        animationDelay: delay !== undefined ? `${delay}s` : undefined,
        ...style,
      }}
    >
      <path d={SPARKLE_PATH} fill={color} />
    </svg>
  );
}

/** Rounded five-point star (letter slides). */
export function SoftStar({ left, top, size, color, className }: ShapeProps) {
  return (
    <svg
      aria-hidden
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ position: "absolute", left, top }}
    >
      <polygon
        points={STAR_POINTS}
        fill={color}
        stroke={color}
        strokeWidth={16}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Small heart (letter slides). */
export function Heart({ left, top, size, color, className }: ShapeProps) {
  return (
    <svg
      aria-hidden
      className={className}
      width={size + 2}
      height={size}
      viewBox="0 0 100 96"
      style={{ position: "absolute", left, top }}
    >
      <path d={HEART_PATH} fill={color} />
    </svg>
  );
}

/** Inline sparkle for use inside flex layouts (house avatars, passport cover). */
export function InlineSparkle({
  size,
  color,
  style,
}: {
  size: number;
  color: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={style}
    >
      <path d={SPARKLE_PATH} fill={color} />
    </svg>
  );
}
