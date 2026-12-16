/* eslint-disable @next/next/no-img-element */
"use client";

import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapHouseMessagesSlide } from "@/types/wrap";
import { WRAP_NAVY_BG, WrapCanvas } from "./WrapCanvas";
import { useCountUp } from "./useCountUp";

const TREE_ORNAMENTS: ReadonlyArray<{
  src: string;
  className: string;
}> = [
  {
    src: "/images/wrap/ornament-1.png",
    className: "left-[-62.37px] top-[171.46px] h-[103.18px] w-[103.18px]",
  },
  {
    src: "/images/wrap/ornament-2.png",
    className: "left-[26.24px] top-[203.02px] h-[103.18px] w-[103.18px]",
  },
  {
    src: "/images/wrap/ornament-3.png",
    className: "left-[-93.94px] top-[277.06px] h-[103.18px] w-[103.18px]",
  },
  {
    src: "/images/wrap/ornament-4.png",
    className: "left-[-4.11px] top-[284.35px] h-[139.59px] w-[139.59px]",
  },
  {
    src: "/images/wrap/ornament-5.png",
    className: "left-[112.42px] top-[332.9px] h-[97.11px] w-[97.11px]",
  },
  {
    src: "/images/wrap/ornament-6.png",
    className: "left-[-146.13px] top-[364.46px] h-[118.96px] w-[118.96px]",
  },
  {
    src: "/images/wrap/ornament-1.png",
    className: "left-[-51.45px] top-[391.17px] h-[103.18px] w-[103.18px]",
  },
  {
    src: "/images/wrap/ornament-3.png",
    className: "left-[48.09px] top-[431.22px] h-[103.18px] w-[103.18px]",
  },
  {
    src: "/images/wrap/ornament-4.png",
    className: "left-[140.34px] top-[459.14px] h-[139.59px] w-[139.59px]",
  },
  {
    src: "/images/wrap/ornament-2.png",
    className: "left-[-201.97px] top-[488.28px] h-[103.18px] w-[103.18px]",
  },
  {
    src: "/images/wrap/ornament-5.png",
    className: "left-[-97.58px] top-[506.48px] h-[97.11px] w-[97.11px]",
  },
  {
    src: "/images/wrap/ornament-6.png",
    className: "left-[-2.9px] top-[502.84px] h-[118.96px] w-[118.96px]",
  },
];

/**
 * Slide 5 (frame 4-1): House message tree illustration on the left with
 * hanging note ornaments and the message count on the right.
 */
export function HouseMessagesSlide({
  slide,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapHouseMessagesSlide>) {
  const animatedCount = useCountUp(slide.count ?? 0, isActive, reducedMotion);
  const formatted = formatWrapNumber(animatedCount);

  const countFontClass =
    formatted.length >= 4
      ? "text-[76px]"
      : formatted.length === 3
        ? "text-[108px]"
        : "text-[124px]";

  return (
    <WrapCanvas
      backgroundColor={WRAP_NAVY_BG}
      ariaLabel="จดหมายที่ฝากไว้ในบ้าน"
    >
      {/* Illustrated Christmas tree on the left */}
      <div
        className="pointer-events-none absolute top-0 left-[-345px] h-[752.66px] w-[747.12px]"
        aria-hidden
      >
        <div className="absolute inset-0 overflow-hidden">
          <img
            src="/images/wrap/tree-main.png"
            alt=""
            className="absolute top-[-19.33%] left-[-0.03%] h-[145.49%] w-[103.62%] max-w-none"
          />
        </div>
      </div>

      {/* Hanging ornament notes on the tree */}
      {TREE_ORNAMENTS.map((ornament, index) => (
        <div
          key={`${ornament.src}-${index}`}
          className={`pointer-events-none absolute ${ornament.className}`}
          aria-hidden
        >
          <img
            src={ornament.src}
            alt=""
            className="h-full w-full max-w-none object-cover"
          />
        </div>
      ))}

      {/* Right-aligned copy & count */}
      <p
        className={`pointer-events-none absolute top-[154px] left-[284px] z-10 w-[160px] -translate-x-1/2 text-center text-[32px] leading-[1.2] font-bold whitespace-pre-line text-white [text-shadow:0_2px_8px_rgba(41,45,96,0.65)] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "80ms" }}
      >
        {slide.label ?? "จดหมาย\nที่ฝากไว้"}
      </p>

      {slide.count !== null ? (
        <>
          <div
            className={`pointer-events-none absolute top-[236px] left-[286px] z-10 flex h-[126px] w-[240px] -translate-x-1/2 items-center justify-center ${reducedMotion ? "" : "wrap-anim-pop"}`}
            style={{ animationDelay: "180ms" }}
          >
            <p
              className={`-rotate-[3.34deg] text-center leading-none font-black text-[#fff3d9] tabular-nums [text-shadow:0_4px_10px_rgba(0,0,0,0.45)] ${countFontClass}`}
            >
              {formatted}
            </p>
          </div>
          <p
            className={`pointer-events-none absolute top-[374px] left-[286px] z-10 w-[150px] -translate-x-1/2 text-center text-[34px] leading-tight font-bold text-white [text-shadow:0_2px_8px_rgba(41,45,96,0.65)] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
            style={{ animationDelay: "260ms" }}
          >
            {slide.unit ?? "ฉบับ"}
          </p>
        </>
      ) : (
        <p className="pointer-events-none absolute top-[268px] left-[284px] z-10 w-[170px] -translate-x-1/2 text-center text-[20px] leading-relaxed font-semibold text-[#fff3d9]/85">
          ยังไม่มีข้อความที่ฝากไว้
        </p>
      )}
    </WrapCanvas>
  );
}
