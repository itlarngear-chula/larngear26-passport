"use client";

import { BadgesClusterSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapBadgesSlide } from "@/types/wrap";
import { useCountUp } from "./useCountUp";

export function BadgesSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapBadgesSlide>) {
  const count = slide.count ?? 0;
  const animated = useCountUp(count, isActive, reducedMotion);

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-6 pt-20 pb-8 text-center"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <div className="space-y-1">
        <p className="text-th-h2 opacity-90">
          {slide.headline ?? "ไม่น่าเชื่อเลย"}
        </p>
        <p className="text-th-h2 font-bold">
          {slide.subline ?? "พวกเราปลดล็อคไปถึง"}
        </p>
      </div>

      <div className="my-auto flex flex-col items-center">
        <p
          className="max-w-full truncate text-8xl leading-none font-black tracking-tight tabular-nums"
          style={{ color: theme.accentPrimary }}
        >
          {formatWrapNumber(animated)}
        </p>
        <p className="text-en-h1 mt-2 font-bold tracking-wide">Badges</p>
      </div>

      <BadgesClusterSvg theme={theme} className="w-full max-w-[340px]" />
    </div>
  );
}
