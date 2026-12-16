"use client";

import { useState } from "react";
import { EnvelopeClosedSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapStaffLetterSlide } from "@/types/wrap";

/**
 * Interactive 2-step staff letter slide matching Figma frames 5-1 & 5-2:
 * - Closed state (5-1): tapping the envelope opens the letter without
 *   advancing the story, then unlocks normal left/right navigation.
 * - Open state (5-2): shows the letter text and house signoff.
 */
export function StaffLetterSlide({
  slide,
  theme,
  reducedMotion,
  onLockNavigation,
}: WrapSlideRenderProps<WrapStaffLetterSlide>) {
  const [opened, setOpened] = useState(false);

  if (!opened) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-between px-7 pt-24 pb-12 text-center"
        style={{ backgroundColor: "#FEFFED", color: theme.background }}
      >
        <h2 className="text-th-h1 max-w-[300px] leading-relaxed font-bold">
          {slide.teaser ?? "4 วันอาจดูสั้น แต่สำหรับพี่ มันมีความหมายมากนะ"}
        </h2>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpened(true);
            onLockNavigation(false);
          }}
          className={`group flex flex-col items-center gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
            reducedMotion ? "" : "transition-transform active:scale-95"
          }`}
        >
          <span className="text-body font-semibold opacity-80">
            {slide.tapHint ?? "แตะเพื่อเปิดอ่านจดหมาย"}
          </span>
          <EnvelopeClosedSvg
            theme={theme}
            className="w-full max-w-[290px] drop-shadow-lg transition-transform group-hover:scale-105"
          />
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center px-6 pt-20 pb-12 text-center"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <div className="relative w-full max-w-[330px]">
        {/* Open letter paper */}
        <div
          className="relative z-10 rounded-2xl px-6 py-8 shadow-xl"
          style={{ backgroundColor: "#FEFFED", color: theme.background }}
        >
          <p className="text-body-lg max-h-[320px] overflow-y-auto leading-relaxed break-words whitespace-pre-line">
            {slide.text}
          </p>
        </div>

        {/* Envelope pocket accent beneath the letter */}
        <div
          aria-hidden
          className="-mt-8 h-24 rounded-b-2xl"
          style={{
            background: `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
          }}
        />
      </div>

      <p
        className="text-body-lg mt-6 max-w-[300px] truncate font-semibold"
        style={{ color: theme.accentPrimary }}
      >
        {slide.signoff}
      </p>
    </div>
  );
}
