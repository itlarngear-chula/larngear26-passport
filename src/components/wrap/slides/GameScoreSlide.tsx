/* eslint-disable @next/next/no-img-element */
"use client";

import { useId } from "react";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapGameScoreSlide } from "@/types/wrap";
import {
  WRAP_NAVY_BG,
  WrapCanvas,
  getHouseAccentColor,
  getHouseGraphicFilter,
} from "./WrapCanvas";
import { useCountUp } from "./useCountUp";

/**
 * Slide 4 (frame 3-1): House game score with diagonal glowing ribbons,
 * illustrated trophy, oversized curved cream score, and curved white label
 * following the bottom horizon arc.
 */
export function GameScoreSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapGameScoreSlide>) {
  const id = useId();
  const scoreArcId = `wrap-score-arc-${id}`;
  const labelArcId = `wrap-label-arc-${id}`;

  const animatedScore = useCountUp(slide.points ?? 0, isActive, reducedMotion);
  const scoreUnit = slide.unit ?? "คะแนนเกม";
  const formatted = formatWrapNumber(animatedScore);
  const accentColor = getHouseAccentColor(theme, "soft");
  const graphicFilter = getHouseGraphicFilter(theme.key);

  const scoreFontSize =
    formatted.length >= 7 ? 92 : formatted.length >= 6 ? 114 : 138;

  return (
    <WrapCanvas
      backgroundColor={WRAP_NAVY_BG}
      ariaLabel={`${scoreUnit} ของบ้าน`}
    >
      {/* Top headlines */}
      <p
        className={`pointer-events-none absolute top-[72px] left-[201px] z-20 w-[390px] -translate-x-1/2 text-center text-[42px] leading-tight font-bold text-white ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "60ms" }}
      >
        {slide.headline ?? "ยามศึกเราร่วมรบ"}
      </p>
      <p
        className={`pointer-events-none absolute top-[134px] left-[201px] z-20 w-[390px] -translate-x-1/2 text-center text-[30px] leading-tight font-bold ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ color: accentColor, animationDelay: "140ms" }}
      >
        {slide.subline ?? "โอโห สุดยอดดด!"}
      </p>

      {/* Diagonal top-right glowing ribbon */}
      <div
        className="pointer-events-none absolute top-[139px] left-[143.15px] flex h-[408.6px] w-[336.8px] items-center justify-center"
        style={{ filter: graphicFilter }}
        aria-hidden
      >
        <div className="flex-none -rotate-[53.68deg]">
          <div className="relative h-[98.47px] w-[434.72px]">
            <img
              src="/images/wrap/score-ribbon-top.svg"
              alt=""
              className="block h-full w-full max-w-none"
            />
          </div>
        </div>
      </div>

      {/* Bottom pastel glow ellipse */}
      <div
        className="pointer-events-none absolute top-[532.05px] left-[-70.62px] flex h-[438.63px] w-[637.52px] items-center justify-center"
        style={{ filter: graphicFilter }}
        aria-hidden
      >
        <div className="flex-none -rotate-[22.6deg]">
          <div className="relative h-[227.03px] w-[596.04px]">
            <img
              src="/images/wrap/score-glow-ellipse.svg"
              alt=""
              className="block h-full w-full max-w-none"
            />
          </div>
        </div>
      </div>

      {/* Bottom-left diagonal ribbon */}
      <div
        className="pointer-events-none absolute top-[555.11px] left-[-53.99px] flex h-[199.98px] w-[180.49px] items-center justify-center"
        style={{ filter: graphicFilter }}
        aria-hidden
      >
        <div className="flex-none rotate-[127.78deg]">
          <div className="relative h-[80.75px] w-[190.44px]">
            <img
              src="/images/wrap/score-ribbon-bottom.svg"
              alt=""
              className="block h-full w-full max-w-none"
            />
          </div>
        </div>
      </div>

      {/* Trophy illustration */}
      <div
        className={`pointer-events-none absolute top-[178px] left-[18px] z-10 flex h-[302px] w-[296px] items-center justify-center ${reducedMotion ? "" : "wrap-anim-pop"}`}
        style={{ filter: graphicFilter, animationDelay: "180ms" }}
        aria-hidden
      >
        <div
          className={`h-full w-full -rotate-[3.37deg] ${reducedMotion ? "" : "wrap-anim-float"}`}
        >
          <img
            src="/images/wrap/trophy.svg"
            alt=""
            className="block h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Curved oversized cream score + curved white "คะแนนเกม" along the arc */}
      {slide.points !== null ? (
        <svg
          viewBox="0 0 402 320"
          className={`pointer-events-none absolute top-[416px] left-0 z-20 h-[320px] w-[402px] overflow-visible ${reducedMotion ? "" : "wrap-anim-rise"}`}
          style={{ animationDelay: "260ms" }}
          aria-label={`${formatted} ${scoreUnit}`}
        >
          <defs>
            <path id={scoreArcId} d="M 28,242 Q 214,158 398,162" fill="none" />
            <path id={labelArcId} d="M 146,312 Q 284,248 402,242" fill="none" />
            <filter
              id={`score-shadow-${id}`}
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
            >
              <feDropShadow
                dx="0"
                dy="6"
                stdDeviation="6"
                floodColor="#000000"
                floodOpacity="0.4"
              />
            </filter>
          </defs>

          <text
            fill="#fff3d9"
            fontSize={scoreFontSize}
            fontWeight="900"
            letterSpacing="-3"
            filter={`url(#score-shadow-${id})`}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            <textPath
              href={`#${scoreArcId}`}
              startOffset="52%"
              textAnchor="middle"
            >
              {formatted}
            </textPath>
          </text>

          <text
            fill="#ffffff"
            fontSize="42"
            fontWeight="800"
            filter={`url(#score-shadow-${id})`}
          >
            <textPath
              href={`#${labelArcId}`}
              startOffset="56%"
              textAnchor="middle"
            >
              {scoreUnit}
            </textPath>
          </text>
        </svg>
      ) : (
        <div className="pointer-events-none absolute top-[520px] left-1/2 z-20 w-[300px] -translate-x-1/2 text-center">
          <p className="text-[22px] font-semibold text-white/85">
            ยังไม่มีข้อมูล{scoreUnit}
          </p>
        </div>
      )}
    </WrapCanvas>
  );
}
