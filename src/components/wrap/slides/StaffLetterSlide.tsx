/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapStaffLetterSlide } from "@/types/wrap";
import { WRAP_NAVY_BG, WrapCanvas } from "./WrapCanvas";

/**
 * Slide 6 (frames 5-1 & 5-2): Interactive staff letter envelope.
 * - Closed (5-1): cream #fff4de background with closed pastel envelope;
 *   locks viewer navigation until the camper taps to open.
 * - Open (5-2): navy #292d60 background with 3-layer SVG open envelope,
 *   cream letter paper carrying the staff message, and signoff below.
 */
export function StaffLetterSlide({
  slide,
  reducedMotion,
  onLockNavigation,
}: WrapSlideRenderProps<WrapStaffLetterSlide>) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    onLockNavigation(!isOpen);
    return () => onLockNavigation(false);
  }, [isOpen, onLockNavigation]);

  const handleOpen = () => {
    setIsOpen(true);
  };

  if (!isOpen) {
    return (
      <WrapCanvas backgroundColor="#fff4de" ariaLabel="จดหมายจากพี่บ้าน">
        {/* Prompt heading */}
        <p className="pointer-events-none absolute top-[104px] left-[201px] z-10 w-[364px] -translate-x-1/2 text-center text-[32px] leading-[1.65] font-bold whitespace-pre-line text-[#292d60]">
          {slide.teaser ?? "4 วันอาจดูสั้น\nแต่สำหรับพี่\nมันมีความหมายมากนะ"}
        </p>

        {/* Tilted tap instruction */}
        <div className="pointer-events-none absolute top-[342px] left-[218px] z-20 flex h-[120px] w-[335px] -translate-x-1/2 items-center justify-center">
          <p className="-rotate-[16.29deg] text-center text-[20px] leading-snug font-medium text-[#292d60]">
            {slide.tapHint ?? "แตะเพื่อเปิดอ่านจดหมาย"}
          </p>
        </div>

        {/* Interactive closed envelope button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpen();
          }}
          aria-label="แตะเพื่อเปิดอ่านจดหมาย"
          className={`absolute top-[336px] left-[-17px] z-10 h-[446px] w-[572px] cursor-pointer rounded-2xl focus-visible:ring-2 focus-visible:ring-[#292d60] focus-visible:outline-none ${
            reducedMotion
              ? ""
              : "transition-transform duration-300 hover:scale-[1.02] active:scale-[0.98]"
          }`}
        >
          <img
            src="/images/wrap/envelope-closed.png"
            alt=""
            className="pointer-events-none h-full w-full max-w-none object-cover"
          />
        </button>

        {/* Subtle sparkle overlay behind text */}
        <img
          src="/images/wrap/sparkle-overlay.png"
          alt=""
          aria-hidden
          className="pointer-events-none absolute top-[-99px] left-[-150px] z-0 h-[850px] w-[634px] max-w-none object-cover opacity-70"
        />
      </WrapCanvas>
    );
  }

  return (
    <WrapCanvas
      backgroundColor={WRAP_NAVY_BG}
      ariaLabel="เปิดอ่านจดหมายจากพี่บ้าน"
    >
      {/* 3-layer open envelope + letter paper */}
      <div
        className={`absolute top-[109px] left-[7px] h-[498px] w-[392px] ${reducedMotion ? "" : "wrap-anim-letter"}`}
      >
        {/* Back flap */}
        <div
          className="pointer-events-none absolute inset-[20.19%_5.21%_4.07%_5.21%]"
          aria-hidden
        >
          <img
            src="/images/wrap/envelope-back.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>

        {/* Cream letter paper */}
        <div
          className="pointer-events-none absolute inset-[3.7%_6.88%_25.56%_7.5%]"
          aria-hidden
        >
          <img
            src="/images/wrap/letter-paper.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>

        {/* Staff letter message printed inside the paper */}
        <div
          data-scrollable="true"
          className="absolute top-[46px] right-[46px] left-[50px] z-10 max-h-[248px] touch-pan-y overflow-y-auto px-2 text-center"
        >
          <p className="text-[20px] leading-[25px] font-semibold whitespace-pre-line text-[#292d60]">
            {slide.text}
          </p>
        </div>

        {/* Front envelope pocket */}
        <div
          className="pointer-events-none absolute inset-[50.93%_5.21%_4.07%_5.21%] z-20"
          aria-hidden
        >
          <img
            src="/images/wrap/envelope-front.svg"
            alt=""
            className="block h-full w-full max-w-none"
          />
        </div>
      </div>

      {/* Staff signoff below the envelope */}
      <p className="pointer-events-none absolute top-[614px] left-[201px] z-20 w-[320px] -translate-x-1/2 text-center text-[20px] leading-snug text-white">
        {slide.signoff}
      </p>

      {/* Sparkle overlay behind envelope */}
      <img
        src="/images/wrap/sparkle-overlay.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute top-0 left-[-50px] z-0 h-[685px] w-[511px] max-w-none object-cover opacity-75"
      />
    </WrapCanvas>
  );
}
