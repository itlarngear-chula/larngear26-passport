/* eslint-disable @next/next/no-img-element */
"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapCampIntroSlide } from "@/types/wrap";
import { WrapCanvas, getHouseGraphicFilter } from "./WrapCanvas";

function formatIntroLine(
  value: string | undefined,
  fallback: string,
  preferredBreakBefore: string,
): string {
  const text = value?.trim();
  if (!text) return fallback;
  if (text.includes("\n")) return text;
  if (text.includes(preferredBreakBefore)) {
    return text.replace(preferredBreakBefore, `\n${preferredBreakBefore}`);
  }
  return text;
}

/**
 * Slide 2 (frame 1-2): 4 วัน camp intro on soft lavender (#e1dbfb) with the
 * winding pastel ribbon, 4-point sparkles, narrative lines, and sticker-outlined
 * house name.
 */
export function CampIntroSlide({
  slide,
  theme,
  reducedMotion,
}: WrapSlideRenderProps<WrapCampIntroSlide>) {
  const days = slide.days ?? 4;
  const graphicFilter = getHouseGraphicFilter(theme.key);
  const houseLabel = slide.houseName.startsWith("บ้าน")
    ? slide.houseName
    : `บ้าน${slide.houseName}`;

  const line1 = formatIntroLine(
    slide.headline,
    "จากคนที่\nไม่เคยรู้จักกัน",
    "ไม่เคยรู้จักกัน",
  );
  const line2 = formatIntroLine(
    slide.subline,
    "สู่เรื่องราวที่เรา\nได้สร้างขึ้นด้วยกัน",
    "ได้สร้างขึ้นด้วยกัน",
  );

  return (
    <WrapCanvas backgroundColor="#e1dbfb" ariaLabel="บทนำ 4 วัน">
      {/* Winding ribbon + 4 วัน + stars */}
      <div className="pointer-events-none absolute top-[51px] left-[9px] h-[670px] w-[395px] overflow-visible">
        <div
          className="absolute inset-[0_-3.85%_0_1.28%]"
          style={{ filter: graphicFilter }}
          aria-hidden
        >
          <img
            src="/images/wrap/intro-ribbon.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>

        {/* 4 วัน */}
        <p
          className={`absolute top-[88px] left-[188px] -translate-x-1/2 text-center text-[112px] leading-none font-black text-[#292d60] ${reducedMotion ? "" : "wrap-anim-pop"}`}
          style={{ animationDelay: "80ms" }}
        >
          {days}
        </p>
        <p
          className={`absolute top-[102px] left-[236px] text-[96px] leading-none font-black text-[#292d60] ${reducedMotion ? "" : "wrap-anim-pop"}`}
          style={{ animationDelay: "140ms" }}
        >
          วัน
        </p>

        {/* Sparkle stars along the ribbon */}
        <img
          src="/images/wrap/star-four-points.svg"
          alt=""
          aria-hidden
          className={`absolute top-[60px] left-[-39px] h-[239px] w-[239px] max-w-none ${reducedMotion ? "" : "wrap-anim-pop"}`}
          style={{ animationDelay: "160ms" }}
        />
        <img
          src="/images/wrap/star-four-points.svg"
          alt=""
          aria-hidden
          className={`absolute top-[236px] left-[-57px] h-[273px] w-[273px] max-w-none ${reducedMotion ? "" : "wrap-anim-pop"}`}
          style={{ animationDelay: "260ms" }}
        />
        <img
          src="/images/wrap/star-four-points.svg"
          alt=""
          aria-hidden
          className={`absolute top-[300px] left-[113px] h-[370px] w-[370px] max-w-none ${reducedMotion ? "" : "wrap-anim-pop"}`}
          style={{ animationDelay: "360ms" }}
        />
      </div>

      {/* Top-left sparkle star */}
      <img
        src="/images/wrap/star-four-points.svg"
        alt=""
        aria-hidden
        className={`pointer-events-none absolute top-[-40px] left-[52px] h-[247px] w-[247px] max-w-none ${reducedMotion ? "" : "wrap-anim-pop"}`}
        style={{ animationDelay: "60ms" }}
      />

      {/* Story line 1 (middle right) */}
      <p
        className={`pointer-events-none absolute top-[378px] left-[242px] w-[248px] -translate-x-1/2 text-center text-[26px] leading-[1.32] font-black whitespace-pre-line text-[#292d60] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "220ms" }}
      >
        {line1}
      </p>

      {/* Story line 2 (lower left) */}
      <p
        className={`pointer-events-none absolute top-[540px] left-[146px] w-[264px] -translate-x-1/2 text-center text-[26px] leading-[1.32] font-black whitespace-pre-line text-[#292d60] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "340ms" }}
      >
        {line2}
      </p>

      {/* House name footer with crisp white outer sticker stroke matching Figma */}
      <p
        className={`pointer-events-none absolute top-[662px] left-[201px] w-[320px] -translate-x-1/2 text-center text-[30px] leading-tight font-black text-[#292d60] ${reducedMotion ? "" : "wrap-anim-pop"}`}
        style={{
          animationDelay: "460ms",
          WebkitTextStroke: "6px #ffffff",
          paintOrder: "stroke fill",
          textShadow: "0 2px 6px rgba(41, 45, 96, 0.16)",
        }}
      >
        {houseLabel}
      </p>
    </WrapCanvas>
  );
}
