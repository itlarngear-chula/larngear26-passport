/* eslint-disable @next/next/no-img-element */
"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapCampIntroSlide } from "@/types/wrap";
import {
  BODONI_NUMERAL,
  Glow,
  Reveal,
  Sparkle,
  Starfield,
  enter,
  splitLines,
} from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";

/** Bright sparkles strung along the ribbon. */
const RIBBON_STARS = [
  { left: 130, top: 92, size: 72, glow: 26 },
  { left: 44, top: 243, size: 70, glow: 23 },
  { left: 37, top: 435, size: 78, glow: 24 },
  { left: 242, top: 532, size: 108, glow: 38 },
] as const;

/** Tiny glimmers around the ribbon stars: [left, top, size, delay]. */
const GLIMMERS: ReadonlyArray<readonly [number, number, number, number]> = [
  [113, 87, 17, 0],
  [189, 141, 14, 0.92],
  [169, 73, 12, 1.84],
  [27, 238, 17, 1.03],
  [101, 291, 14, 1.95],
  [82, 225, 11, 2.88],
  [18, 429, 19, 2.07],
  [101, 488, 16, 0],
  [79, 415, 12, 0.92],
  [216, 524, 26, 0.11],
  [330, 605, 22, 1.03],
  [300, 504, 17, 1.95],
];

/** 02 · "4 วัน": camp length with a glowing ribbon winding down the sky. */
export function CampIntroSlide({
  slide,
  reducedMotion,
}: WrapSlideRenderProps<WrapCampIntroSlide>) {
  const headline = splitLines(slide.headline, ["จากคนที่", "ไม่เคยรู้จักกัน"]);
  const subline = splitLines(slide.subline, [
    "สู่เรื่องราวที่เรา",
    "ได้สร้างขึ้นด้วยกัน",
  ]);

  return (
    <WrapCanvas
      background={WRAP_COLORS.indigo}
      ariaLabel={`${slide.days} วัน`}
      reducedMotion={reducedMotion}
    >
      <Glow
        left={120}
        top={70}
        size={420}
        color={WRAP_COLORS.royal}
        opacity={0.85}
      />
      <Glow
        left={-130}
        top={450}
        size={300}
        color={WRAP_COLORS.pink}
        opacity={0.28}
      />
      <Glow
        left={200}
        top={560}
        size={260}
        color={WRAP_COLORS.lavender}
        opacity={0.25}
      />
      <Starfield seed={2} />

      <img
        className="wr-fade-in"
        src="/images/wrap/v2/ribbon-days-wide.svg"
        alt=""
        aria-hidden
        style={{
          ...enter(0.1),
          position: "absolute",
          left: 0,
          top: 0,
          // Wider than the artboard, to reach the edge on short phones.
          width: 562,
          height: 874,
          maxWidth: "none",
          filter: "drop-shadow(0 0 22px rgba(219,188,245,.6))",
        }}
      />

      <Reveal delay={0.5} fadeOnly>
        {RIBBON_STARS.map((star, index) => (
          <Sparkle
            key={`${star.left}-${star.top}`}
            left={star.left}
            top={star.top}
            size={star.size}
            color={WRAP_COLORS.cream}
            glow={star.glow}
            className="wr-glint"
            delay={index * 0.99}
          />
        ))}
        {GLIMMERS.map(([left, top, size, delay]) => (
          <Sparkle
            key={`${left}-${top}`}
            left={left}
            top={top}
            size={size}
            color="#FFF6C8"
            glow={6}
            className="wr-glimmer"
            delay={delay}
          />
        ))}
        <Sparkle
          left={352}
          top={250}
          size={14}
          color={WRAP_COLORS.lemon}
          glow={6}
          delay={0.9}
        />
        <Sparkle
          left={40}
          top={560}
          size={12}
          color={WRAP_COLORS.blush}
          glow={5}
          delay={2.4}
        />
        <Sparkle
          left={330}
          top={470}
          size={10}
          color={WRAP_COLORS.cream}
          glow={4}
          delay={1.5}
        />
      </Reveal>

      <div
        style={{
          position: "absolute",
          right: 42,
          top: 164,
          display: "flex",
          alignItems: "baseline",
          gap: 6,
        }}
      >
        <span
          className="wr-pop-up"
          style={{
            ...enter(0.8),
            ...BODONI_NUMERAL,
            fontSize: 150,
            lineHeight: 1,
            textShadow: "0 0 34px rgba(219,188,245,.65)",
          }}
        >
          {slide.days}
        </span>
        <span
          className="wr-pop-up"
          style={{
            ...enter(1.05),
            fontWeight: 400,
            fontSize: 74,
            lineHeight: 1.3,
            color: WRAP_COLORS.pink,
            textShadow: "0 0 18px rgba(252,172,201,.5)",
          }}
        >
          วัน
        </span>
      </div>

      <p
        style={{
          position: "absolute",
          right: 50,
          top: 418,
          margin: 0,
          textAlign: "right",
          fontWeight: 400,
          fontSize: 25,
          lineHeight: 1.45,
        }}
      >
        {headline.map((line, index) => (
          <span
            key={line}
            className="wr-pop-up"
            style={{ display: "block", ...enter(1.4 + index * 0.25) }}
          >
            {line}
          </span>
        ))}
      </p>
      <p
        style={{
          position: "absolute",
          left: 26,
          top: 636,
          margin: 0,
          fontWeight: 400,
          fontSize: 25,
          lineHeight: 1.45,
          color: WRAP_COLORS.lavender,
        }}
      >
        {subline.map((line, index) => (
          <span
            key={line}
            className="wr-pop-up"
            style={{ display: "block", ...enter(1.95 + index * 0.25) }}
          >
            {line}
          </span>
        ))}
      </p>
    </WrapCanvas>
  );
}
