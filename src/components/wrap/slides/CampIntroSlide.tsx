"use client";

import { RibbonPathSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapCampIntroSlide } from "@/types/wrap";

export function CampIntroSlide({
  slide,
  theme,
}: WrapSlideRenderProps<WrapCampIntroSlide>) {
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-7 pt-20 pb-12"
      style={{
        background: `linear-gradient(180deg, #EFE7FD 0%, ${theme.gradientFrom}55 100%)`,
        color: theme.background,
      }}
    >
      <RibbonPathSvg
        theme={theme}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      <div className="relative z-10 mt-6 flex items-baseline justify-center gap-3 text-center">
        <span className="text-7xl font-black tracking-tight">{slide.days}</span>
        <span className="text-th-h1 text-4xl font-bold">วัน</span>
      </div>

      <div className="relative z-10 my-auto space-y-12 py-6">
        <p className="text-th-h2 ml-auto max-w-[220px] text-right leading-snug font-bold">
          {slide.headline ?? "จากคนที่ไม่เคยรู้จักกัน"}
        </p>
        <p className="text-th-h2 max-w-[240px] text-left leading-snug font-bold">
          {slide.subline ?? "สู่เรื่องราวที่เราได้สร้างขึ้นด้วยกัน"}
        </p>
      </div>

      <div className="relative z-10 text-center">
        <span
          className="text-th-h2 inline-block max-w-full truncate rounded-full px-6 py-2 font-bold shadow-xs"
          style={{
            backgroundColor: theme.background,
            color: theme.text,
          }}
        >
          บ้าน{slide.houseName}
        </span>
      </div>
    </div>
  );
}
