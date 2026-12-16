/* eslint-disable @next/next/no-img-element */
"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapCoverSlide } from "@/types/wrap";
import { WRAP_NAVY_BG, WrapCanvas, getHouseGraphicFilter } from "./WrapCanvas";

/**
 * Slide 1 (frame 1-1): LARNGEAR 26 WRAP cover with pastel horizon arc and
 * swipe-up cue.
 */
export function CoverSlide({
  slide,
  theme,
  reducedMotion,
  onNext,
}: WrapSlideRenderProps<WrapCoverSlide>) {
  const graphicFilter = getHouseGraphicFilter(theme.key);

  return (
    <WrapCanvas backgroundColor={WRAP_NAVY_BG} ariaLabel="Larngear 26 Wrap">
      {/* LARNGEAR */}
      <p
        className={`pointer-events-none absolute top-[81px] left-[201px] w-[398px] -translate-x-1/2 text-center text-[60px] leading-none font-black tracking-tight text-white [text-shadow:0_4px_4px_rgba(0,0,0,0.25)] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "60ms" }}
      >
        LARNGEAR
      </p>

      {/* 26 wordmark SVG */}
      <div
        className={`pointer-events-none absolute top-[184px] left-[37px] h-[95px] w-[141px] ${reducedMotion ? "" : "wrap-anim-pop"}`}
        style={{ animationDelay: "160ms" }}
        aria-hidden
      >
        <img
          src="/images/wrap/26.svg"
          alt=""
          className="block h-full w-full max-w-none"
        />
      </div>

      {/* Tilted WRAP wordmark SVG */}
      <div
        className={`pointer-events-none absolute top-[305.64px] left-[31.91px] flex h-[135.97px] w-[339.67px] items-center justify-center ${reducedMotion ? "" : "wrap-anim-pop"}`}
        style={{ filter: graphicFilter, animationDelay: "260ms" }}
        aria-hidden
      >
        <div className="flex-none -rotate-[6.27deg]">
          <div className="relative h-[100.44px] w-[330.68px]">
            <img
              src="/images/wrap/wrap-wordmark.svg"
              alt=""
              className="block h-full w-full max-w-none"
            />
          </div>
        </div>
      </div>

      {/* Bottom pastel gradient horizon arc */}
      <div
        className="pointer-events-none absolute top-[428px] left-[-64px] h-[546px] w-[705px]"
        style={{ filter: graphicFilter }}
        aria-hidden
      >
        <img
          src="/images/wrap/cover-arc.svg"
          alt=""
          className="block h-full w-full max-w-none"
        />
      </div>

      {/* Swipe-up chevron and cue */}
      <button
        type="button"
        data-allow-swipe="true"
        onClick={(e) => {
          e.stopPropagation();
          onNext();
        }}
        className="absolute top-[662px] left-1/2 z-10 flex w-[300px] -translate-x-1/2 cursor-pointer flex-col items-center gap-1 rounded-full py-1 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
      >
        <img
          src="/images/wrap/chevron-up.svg"
          alt=""
          aria-hidden
          className={`h-[21px] w-[17px] ${reducedMotion ? "" : "animate-bounce"}`}
        />
        <span className="text-center text-[19px] leading-snug font-normal text-white [text-shadow:0_1px_4px_rgba(41,45,96,0.35)]">
          {slide.swipeHint || "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา"}
        </span>
      </button>
    </WrapCanvas>
  );
}
