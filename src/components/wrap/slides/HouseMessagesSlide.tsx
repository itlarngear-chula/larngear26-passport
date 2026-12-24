/* eslint-disable @next/next/no-img-element */
"use client";

import type { CSSProperties } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapHouseMessagesSlide } from "@/types/wrap";
import {
  BODONI_NUMERAL,
  Reveal,
  Sparkle,
  Starfield,
  enter,
  splitLines,
} from "./decor";
import { useCountUp } from "./useCountUp";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";

/** Snowflakes: [left, top, size, opacity, duration, delay]. */
const SNOWFLAKES: ReadonlyArray<
  readonly [number, number, number, number, number, number]
> = [
  [241, 637, 4, 0.55, 8.9, -2.6],
  [177, 524, 4, 0.55, 13.3, -1.1],
  [376, 398, 3, 0.95, 11.9, -6.3],
  [84, 182, 3, 0.55, 7.4, -1.9],
  [356, 402, 6, 0.7, 13.2, -12.9],
  [349, 239, 6, 0.85, 12.6, -12.5],
  [111, 416, 4, 0.55, 9.4, -0.6],
  [214, 66, 4, 0.7, 12.9, -1.9],
  [221, 763, 3, 0.7, 13.7, -0.1],
  [107, 348, 3, 0.55, 13.2, -1.9],
  [260, 96, 5, 0.95, 10.5, -12.9],
  [39, 417, 3, 0.7, 11.5, -1.3],
  [92, 633, 6, 0.7, 13.7, -0.8],
  [385, 284, 6, 0.55, 14.0, -14.0],
  [365, 422, 3, 0.85, 8.1, -7.1],
  [349, 544, 5, 0.85, 11.0, -9.6],
  [60, 608, 4, 0.55, 10.2, -5.6],
  [198, 828, 5, 0.7, 9.3, -6.1],
  [117, 464, 4, 0.85, 9.3, -1.2],
  [56, 539, 3, 0.95, 7.2, -10.9],
  [258, 364, 6, 0.55, 12.4, -7.9],
  [221, 673, 3, 0.85, 7.7, -10.7],
  [290, 388, 3, 0.85, 11.7, -2.4],
  [19, 61, 3, 0.55, 8.8, -2.3],
  [314, 161, 3, 0.95, 7.3, -6.3],
  [154, 636, 3, 0.7, 13.8, -5.0],
  [250, 585, 4, 0.85, 8.0, -1.2],
  [360, 130, 3, 0.95, 9.9, -2.0],
];

/** Ornaments hanging on the tree. */
const ORNAMENTS: ReadonlyArray<{ src: string; style: CSSProperties }> = [
  { src: "bells", style: { left: 23, top: 329, width: 94, height: 72 } },
  { src: "stocking", style: { left: 2, top: 434, width: 77, height: 83 } },
  { src: "candy-cane", style: { left: 129, top: 443, width: 44, height: 83 } },
  { src: "letter", style: { left: 31, top: 581, width: 86, height: 66 } },
  {
    src: "snowman",
    style: {
      left: 167,
      top: 571,
      width: 69,
      height: 86,
      transform: "scaleX(-1)",
    },
  },
];

/** 09 · "จดหมาย 128 ฉบับ": letters left on the house Christmas tree board. */
export function HouseMessagesSlide({
  slide,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapHouseMessagesSlide>) {
  const count = useCountUp(
    slide.count ?? 0,
    isActive,
    reducedMotion,
    900,
    1900,
  );
  const label = splitLines(slide.label, ["จดหมาย", "ที่ฝากไว้"]);

  return (
    <WrapCanvas
      background={WRAP_COLORS.navy}
      ariaLabel={`จดหมาย ${slide.count ?? 0} ฉบับ`}
      reducedMotion={reducedMotion}
    >
      <Starfield seed={9} />

      <div
        aria-hidden
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {SNOWFLAKES.map(([left, top, size, opacity, duration, delay]) => (
          <span
            key={`${left}-${top}`}
            className="wr-snow"
            style={
              {
                left,
                top,
                width: size,
                height: size,
                opacity,
                "--y": `${top}px`,
                animationDuration: `${duration}s`,
                animationDelay: `${delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Snowy ground, 140 px past each side for short phones */}
      <svg
        aria-hidden
        width={402}
        height={150}
        viewBox="0 0 402 150"
        style={{
          position: "absolute",
          left: 0,
          top: 724,
          overflow: "visible",
          filter: "drop-shadow(0 -6px 18px rgba(254,255,237,.35))",
        }}
      >
        <defs>
          <linearGradient id="wr-snow-back" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E9EEFF" />
            <stop offset="1" stopColor="#C9D3F5" />
          </linearGradient>
          <linearGradient id="wr-snow-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset=".6" stopColor="#EEF2FF" />
            <stop offset="1" stopColor="#DCE3FA" />
          </linearGradient>
        </defs>
        <path
          d="M-140 44C-95 50 -45 46 0 30C50 12 95 22 140 26C190 30 230 8 285 14C330 19 370 30 402 22C434 14 490 20 542 26V210H-140Z"
          fill="url(#wr-snow-back)"
        />
        <path
          d="M-140 62C-95 72 -45 68 0 52C40 38 85 44 125 46C175 48 210 30 262 34C310 38 355 52 402 44C449 36 500 44 542 48V210H-140Z"
          fill="url(#wr-snow-front)"
        />
      </svg>

      <img
        className="wr-rise-in"
        src="/images/wrap/v2/tree.webp"
        alt=""
        aria-hidden
        style={{
          ...enter(0.1),
          position: "absolute",
          left: -247,
          top: 110,
          width: 633,
          height: 730,
          maxWidth: "none",
        }}
      />
      {ORNAMENTS.map((ornament, index) => (
        <Reveal key={ornament.src} delay={0.5 + index * 0.15}>
          <img
            src={`/images/wrap/v2/${ornament.src}.webp`}
            alt=""
            aria-hidden
            style={{ position: "absolute", ...ornament.style }}
          />
        </Reveal>
      ))}

      <div
        style={{
          position: "absolute",
          right: 40,
          top: 160,
          textAlign: "right",
        }}
      >
        <div style={{ fontWeight: 400, fontSize: 30, lineHeight: 1.45 }}>
          {label.map((line, index) => (
            <span
              key={line}
              className="wr-pop-up"
              style={{ display: "block", ...enter(1.3 + index * 0.25) }}
            >
              {line}
            </span>
          ))}
        </div>
        <div
          className="wr-pop-up"
          style={{
            ...enter(1.9),
            ...BODONI_NUMERAL,
            fontSize: 96,
            lineHeight: 1.05,
            textShadow: "0 0 34px rgba(142,253,234,.55)",
          }}
        >
          {formatWrapNumber(count)}
        </div>
        <div
          className="wr-pop-up"
          style={{
            ...enter(2.2),
            fontWeight: 400,
            fontSize: 28,
            lineHeight: 1.4,
            color: WRAP_COLORS.pink,
          }}
        >
          {slide.unit || "ฉบับ"}
        </div>
        <div
          className="wr-pop-up"
          style={{
            ...enter(2.5),
            fontSize: 16,
            lineHeight: 1.5,
            color: WRAP_COLORS.lavender,
            marginTop: 10,
          }}
        >
          เยอะจนต้นคริสต์มาส
          <br />
          แทบรับไม่ไหวเลย
        </div>
      </div>

      <Sparkle
        left={300}
        top={110}
        size={16}
        color={WRAP_COLORS.lemon}
        className="wr-blink"
      />
      <Sparkle
        left={360}
        top={560}
        size={14}
        color={WRAP_COLORS.blush}
        className="wr-blink"
        delay={1.4}
      />
    </WrapCanvas>
  );
}
