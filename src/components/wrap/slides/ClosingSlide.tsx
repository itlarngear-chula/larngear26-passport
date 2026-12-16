/* eslint-disable @next/next/no-img-element */
"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapClosingSlide } from "@/types/wrap";
import { WRAP_NAVY_BG, WrapCanvas, getHouseAccentColor } from "./WrapCanvas";

/**
 * Slide 7 (frame 6-1): 8-house constellation with mascot icons, planet arc,
 * thank-you copy, and Replay / Home pill buttons.
 */
export function ClosingSlide({
  slide,
  theme,
  reducedMotion,
  onReplay,
  onClose,
}: WrapSlideRenderProps<WrapClosingSlide>) {
  const accentColor = getHouseAccentColor(theme, "soft");

  return (
    <WrapCanvas
      backgroundColor={WRAP_NAVY_BG}
      ariaLabel="ปิดท้าย Larngear 26 Wrap"
    >
      {/* Top constellation headings */}
      <p className="pointer-events-none absolute top-[84px] left-[200.5px] z-10 w-[330px] -translate-x-1/2 text-center text-[24px] leading-snug font-medium text-white">
        {slide.title ?? "จากดาวคนละดวง"}
      </p>
      <p
        className="pointer-events-none absolute top-[122px] left-[200.5px] z-10 w-[360px] -translate-x-1/2 text-center text-[34px] leading-tight font-semibold"
        style={{ color: accentColor }}
      >
        {slide.subtitle ?? "สู่กลุ่มดาวเดียวกัน"}
      </p>

      {/* 8-house constellation lines, stars & inner mascot icons */}
      <div
        className="pointer-events-none absolute top-[202px] left-[22px] h-[160px] w-[365px]"
        aria-hidden
      >
        <div className="absolute inset-[15.2%_5.94%_23.2%_5.94%]">
          <img
            src="/images/wrap/constellation-lines.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>
        <div className="absolute inset-[2.4%_0.94%_12.8%_1.87%]">
          <img
            src="/images/wrap/constellation-stars.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>

        {/* House icon 2 */}
        <div className="absolute top-[81px] right-[48.22%] left-[37.26%] aspect-[388/438] overflow-hidden">
          <img
            src="/images/wrap/house-icon-2.png"
            alt=""
            className="absolute top-[-32.88%] left-[-102.06%] h-[438.58%] w-[369.33%] max-w-none"
          />
        </div>
        {/* House icon 3 */}
        <div className="absolute top-[113px] left-[269px] h-[49px] w-[67px] overflow-hidden">
          <img
            src="/images/wrap/house-icon-3.png"
            alt=""
            className="absolute top-[-26.94%] left-[-106.44%] h-[414.01%] w-[224.96%] max-w-none"
          />
        </div>
        {/* House icon 4 */}
        <div className="absolute top-[41px] right-[89.86%] left-[-2.74%] aspect-[323/241] overflow-hidden">
          <img
            src="/images/wrap/house-icon-4.png"
            alt=""
            className="absolute top-[-215.77%] left-[-12.38%] h-[797.1%] w-[443.65%] max-w-none"
          />
        </div>
        {/* House icon 5 */}
        <div className="absolute top-[-5px] left-[54px] h-[56px] w-[57px] overflow-hidden">
          <img
            src="/images/wrap/house-icon-5.png"
            alt=""
            className="absolute top-[-244.55%] left-[-48.77%] h-[373.74%] w-[271.92%] max-w-none"
          />
        </div>
      </div>

      {/* Outer 4 house mascot icons around the constellation */}
      <div
        className="pointer-events-none absolute top-[338px] right-[67.91%] left-[20.9%] aspect-[335/429] overflow-hidden"
        aria-hidden
      >
        <img
          src="/images/wrap/house-icon-1.png"
          alt=""
          className="absolute top-[-149.88%] left-0 h-[447.79%] w-[427.76%] max-w-none"
        />
      </div>
      <div
        className="pointer-events-none absolute top-[179px] left-[236px] h-[73px] w-[46px] overflow-hidden"
        aria-hidden
      >
        <img
          src="/images/wrap/house-icon-6.png"
          alt=""
          className="absolute top-[-57.45%] left-[-258.25%] h-[298.29%] w-[358.25%] max-w-none"
        />
      </div>
      <div
        className="pointer-events-none absolute top-[252px] left-[338px] h-[59px] w-[53px] overflow-hidden"
        aria-hidden
      >
        <img
          src="/images/wrap/house-icon-7.png"
          alt=""
          className="absolute top-[-205.08%] left-[-120.3%] h-[325.59%] w-[269.36%] max-w-none"
        />
      </div>
      <div
        className="pointer-events-none absolute top-[358px] left-[185px] h-[46px] w-[74px] overflow-hidden"
        aria-hidden
      >
        <img
          src="/images/wrap/house-icon-8.png"
          alt=""
          className="absolute top-[-126.79%] left-[-82.6%] h-[571.73%] w-[262.45%] max-w-none"
        />
      </div>

      {/* Bottom planet arc + thank-you text + CTA pills */}
      <div
        className={`absolute top-[390px] left-[-157px] h-[495px] w-[716px] ${reducedMotion ? "" : "wrap-anim-rise"}`}
        style={{ animationDelay: "180ms" }}
      >
        <div
          className="pointer-events-none absolute inset-[8.28%_0_0_0]"
          aria-hidden
        >
          <img
            src="/images/wrap/closing-planet.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>

        <p className="pointer-events-none absolute inset-[20.4%_27%_66%_27%] text-center text-[24px] leading-[1.35] font-semibold whitespace-pre-line text-white">
          {slide.message ?? "ขอบคุณที่มาเป็นส่วนหนึ่ง\nของเรื่องราวของเรา"}
        </p>

        {/* ดูอีกครั้ง */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onReplay();
          }}
          className="absolute top-[44.44%] right-[51.26%] bottom-[45.66%] left-[25%] z-20 flex cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#fdf1d9] to-[#fee5b1] px-4 text-[18px] font-semibold whitespace-nowrap text-[#292d60] shadow-md transition active:scale-[0.98]"
        >
          ดูอีกครั้ง
        </button>

        {/* กลับหน้าหลัก */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute top-[44.44%] right-[25.56%] bottom-[45.66%] left-[50.7%] z-20 flex cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#f3cbe4] to-[#fda4dc] px-4 text-[18px] font-semibold whitespace-nowrap text-[#292d60] shadow-md transition active:scale-[0.98]"
        >
          กลับหน้าหลัก
        </button>
      </div>
    </WrapCanvas>
  );
}
