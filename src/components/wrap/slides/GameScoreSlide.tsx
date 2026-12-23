"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapGameScoreSlide } from "@/types/wrap";
import {
  BODONI_NUMERAL,
  Glow,
  Reveal,
  Sparkle,
  Starfield,
  enter,
} from "./decor";
import { useCountUp } from "./useCountUp";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";

/** Sparkles around the trophy: [left, top, size, color, delay]. */
const SPARKLES: ReadonlyArray<
  readonly [number, number, number, string, number]
> = [
  [300, 214, 22, WRAP_COLORS.lemon, 0],
  [40, 214, 16, WRAP_COLORS.cream, 0.6],
  [318, 372, 14, WRAP_COLORS.mint, 1.2],
  [24, 470, 18, WRAP_COLORS.blush, 1.8],
  [350, 520, 12, WRAP_COLORS.cream, 2.4],
  [262, 140, 12, WRAP_COLORS.lavender, 3],
];

/** 05 · "ยามศึกเราร่วมรบ": the house's total mini-game score and a trophy. */
/**
 * Score font size from the final score, so it fits the slide and does not
 * jump while counting up. Camp totals reach the hundred thousands.
 */
function scoreFontSize(points: number): number {
  const length = formatWrapNumber(points).length;
  if (length <= 5) return 118; // up to 9,999
  if (length <= 7) return 68; // up to 999,999
  return 56;
}

export function GameScoreSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapGameScoreSlide>) {
  const points = useCountUp(
    slide.points ?? 0,
    isActive,
    reducedMotion,
    1200,
    1700,
  );

  const fontSize = scoreFontSize(slide.points ?? 0);

  return (
    <WrapCanvas
      background={WRAP_COLORS.midnight}
      ariaLabel={`${formatWrapNumber(slide.points ?? 0)} คะแนน`}
      reducedMotion={reducedMotion}
    >
      <Glow
        left={120}
        top={-40}
        size={420}
        color={WRAP_COLORS.royal}
        opacity={0.85}
      />
      <Glow
        left={-130}
        top={480}
        size={300}
        color={WRAP_COLORS.pink}
        opacity={0.25}
      />
      <Starfield seed={5} />

      {/* Diagonal ribbon and wave */}
      <Reveal delay={0.1} fadeOnly>
        <svg
          aria-hidden
          width={402}
          height={874}
          viewBox="0 0 402 874"
          style={{ position: "absolute", left: 0, top: 0 }}
        >
          <defs>
            <linearGradient
              id="wr-score-ribbon"
              x1="402"
              y1="180"
              x2="0"
              y2="780"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#FCCDEB" />
              <stop offset=".22" stopColor="#E1BBEC" />
              <stop offset=".42" stopColor="#B9A1ED" />
              <stop offset=".7" stopColor="#9C88DC" stopOpacity=".55" />
              <stop offset="1" stopColor="#8E7BE0" stopOpacity=".25" />
            </linearGradient>
            <linearGradient
              id="wr-score-wave"
              x1="0"
              y1="640"
              x2="402"
              y2="874"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#DBBCF5" />
              <stop offset=".6" stopColor="#A88BE6" />
              <stop offset="1" stopColor="#7E5FD6" />
            </linearGradient>
          </defs>
          <path d="M402 139V309L0 832V713Z" fill="url(#wr-score-ribbon)" />
          <path
            d="M0 768C110 700 250 662 402 648V874H0Z"
            fill="url(#wr-score-wave)"
            style={{ filter: "drop-shadow(0 -10px 30px rgba(219,188,245,.5))" }}
          />
        </svg>
      </Reveal>

      <Reveal delay={1.05}>
        <div
          aria-hidden
          style={{
            position: "absolute",
            left: 46,
            top: 220,
            width: 260,
            height: 260,
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(254,255,237,.28),rgba(219,188,245,0) 68%)",
          }}
        />

        {/* Trophy */}
        <svg
          aria-hidden
          className="wr-float"
          viewBox="30 34 665 694"
          style={{
            position: "absolute",
            left: 16,
            top: 168,
            width: 284,
            height: 462,
            filter: "drop-shadow(0 0 22px rgba(219,188,245,.55))",
          }}
        >
          <defs>
            <linearGradient
              id="wr-trophy-cup"
              x1="95"
              y1="240"
              x2="470"
              y2="640"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#B9A1ED" />
              <stop offset=".45" stopColor="#FCCDEB" />
              <stop offset="1" stopColor="#F0B0DD" />
            </linearGradient>
            <linearGradient
              id="wr-trophy-base"
              x1="262"
              y1="640"
              x2="528"
              y2="720"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#C0AAF1" />
              <stop offset="1" stopColor="#B198EB" />
            </linearGradient>
          </defs>
          <polyline
            points="150,326 62,372 142,516 288,582"
            fill="none"
            stroke="#EDBBE9"
            strokeWidth={48}
            strokeLinejoin="miter"
          />
          <polyline
            points="584,288 658,318 616,482 494,560"
            fill="none"
            stroke="#E4B2E8"
            strokeWidth={46}
            strokeLinejoin="miter"
          />
          <path
            d="M95 243L603 198L470 628L300 640Z"
            fill="url(#wr-trophy-cup)"
          />
          <path
            d="M300 640L465 628L528 700L262 722Z"
            fill="url(#wr-trophy-base)"
          />
          <path
            d="M333 40Q382 211 550 232Q389 286 372 478Q321 291 152 266Q315 217 333 40Z"
            fill={WRAP_COLORS.sand}
          />
        </svg>
      </Reveal>

      <Reveal delay={1.35} fadeOnly>
        {SPARKLES.map(([left, top, size, color, delay]) => (
          <Sparkle
            key={`${left}-${top}`}
            left={left}
            top={top}
            size={size}
            color={color}
            className="wr-blink"
            delay={delay}
          />
        ))}
      </Reveal>

      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 92,
          textAlign: "center",
        }}
      >
        <div
          className="wr-pop-up"
          style={{
            ...enter(0.3),
            fontWeight: 500,
            fontSize: 36,
            lineHeight: 1.35,
            textShadow: "0 0 18px rgba(219,188,245,.6)",
          }}
        >
          {slide.headline || "ยามศึกเราร่วมรบ"}
        </div>
        <div
          className="wr-pop-up"
          style={{
            ...enter(0.55),
            fontWeight: 400,
            fontSize: 24,
            lineHeight: 1.35,
            color: WRAP_COLORS.pink,
          }}
        >
          {slide.subline || "โอโห สุดยอดดดด!"}
        </div>
        <div
          className="wr-pop-up"
          style={{ fontSize: 17, lineHeight: 1.5, marginTop: 6, ...enter(0.8) }}
        >
          <span style={{ color: WRAP_COLORS.lavender }}>
            บ้าน{theme.houseName}
          </span>
          ได้คะแนนจากการเล่นมินิเกม
        </div>
      </div>

      <Reveal delay={1.7}>
        <div
          style={{
            ...BODONI_NUMERAL,
            position: "absolute",
            left: 16,
            right: 8,
            // Smaller scores sit lower so they stay just above "คะแนน".
            top: 565 + (118 - fontSize) * 0.9,
            textAlign: "center",
            transform: "rotate(-7deg)",
            fontSize,
            lineHeight: 1.1,
            color: WRAP_COLORS.sand,
            textShadow:
              "0 0 28px rgba(249,235,76,.35),0 6px 0 rgba(8,23,56,.35)",
          }}
        >
          {formatWrapNumber(points)}
        </div>
      </Reveal>
      <Reveal delay={2.1}>
        <div
          style={{
            position: "absolute",
            right: 30,
            top: 690,
            transform: "rotate(-7deg)",
            fontWeight: 500,
            fontSize: 46,
            lineHeight: 1.2,
            textShadow: "0 3px 12px rgba(63,63,149,.55)",
          }}
        >
          คะแนน
        </div>
      </Reveal>
    </WrapCanvas>
  );
}
