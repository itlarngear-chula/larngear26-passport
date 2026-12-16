/* eslint-disable @next/next/no-img-element */
"use client";

import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapBadgesSlide } from "@/types/wrap";
import { WRAP_NAVY_BG, WrapCanvas, getHouseAccentColor } from "./WrapCanvas";
import { useCountUp } from "./useCountUp";

/**
 * Slide 3 (frame 2-1): House badges unlocked stat slide with oversized count
 * and 3 illustrated ribbon badges.
 */
export function BadgesSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapBadgesSlide>) {
  const animatedCount = useCountUp(slide.count ?? 0, isActive, reducedMotion);
  const formatted = formatWrapNumber(animatedCount);
  const accentColor = getHouseAccentColor(theme, "pink");

  const digitLength = formatted.length;
  const countFontClass =
    digitLength >= 4
      ? "text-[118px] top-[185px]"
      : digitLength === 3
        ? "text-[165px] top-[160px]"
        : "text-[215px] top-[140px]";

  return (
    <WrapCanvas backgroundColor={WRAP_NAVY_BG} ariaLabel="สถิติ Badges ของบ้าน">
      {/* Top headlines */}
      <p
        className={`pointer-events-none absolute top-[62px] left-[201px] w-[390px] -translate-x-1/2 text-center text-[34px] leading-tight font-extrabold text-[#fff3d9] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "60ms" }}
      >
        {slide.headline ?? "ไม่น่าเชื่อเลย"}
      </p>
      <p
        className={`pointer-events-none absolute top-[111px] left-[201px] w-[390px] -translate-x-1/2 text-center text-[34px] leading-tight font-extrabold ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ color: accentColor, animationDelay: "140ms" }}
      >
        {slide.subline ?? "พวกเราปลดล็อคไปถึง"}
      </p>

      {/* Big badge count or graceful null fallback */}
      {slide.count !== null ? (
        <>
          <p
            className={`pointer-events-none absolute left-[202px] w-[380px] -translate-x-1/2 text-center leading-none font-black text-[#fff3d9] tabular-nums [text-shadow:0_4px_4px_rgba(0,0,0,0.5)] ${countFontClass} ${reducedMotion ? "" : "wrap-anim-pop"}`}
            style={{ animationDelay: "200ms" }}
          >
            {formatted}
          </p>
          <p
            className={`pointer-events-none absolute top-[352px] left-[201px] w-[300px] -translate-x-1/2 text-center text-[62px] leading-none font-bold text-[#fff3d9] [text-shadow:0_4px_4px_rgba(0,0,0,0.25)] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
            style={{ animationDelay: "280ms" }}
          >
            Badges
          </p>
        </>
      ) : (
        <p className="pointer-events-none absolute top-[250px] left-[201px] w-[300px] -translate-x-1/2 text-center text-[22px] leading-relaxed font-semibold text-[#fff3d9]/85">
          ยังไม่มีข้อมูล Badges
        </p>
      )}

      {/* 3 Figma ribbon badges at bottom */}
      <div
        className={`pointer-events-none absolute top-[430px] left-[-27px] h-[292px] w-[443px] ${reducedMotion ? "" : "wrap-anim-rise"}`}
        style={{ animationDelay: "320ms" }}
        aria-hidden
      >
        <div className="absolute inset-[21.92%_58.77%_7.67%_3.16%]">
          <img
            src="/images/wrap/badge-pink.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>
        <div className="absolute inset-[26.85%_2.98%_3.29%_60%]">
          <img
            src="/images/wrap/badge-mint.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>
        <div className="absolute inset-[4.38%_32.46%_26.3%_34.56%]">
          <img
            src="/images/wrap/badge-lavender.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>
      </div>
    </WrapCanvas>
  );
}
