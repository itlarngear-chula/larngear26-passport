"use client";

import { TrophyRibbonSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapGameScoreSlide } from "@/types/wrap";
import { useCountUp } from "./useCountUp";

export function GameScoreSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapGameScoreSlide>) {
  const points = slide.points ?? 0;
  const animated = useCountUp(points, isActive, reducedMotion);

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-6 pt-20 pb-12 text-center"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <div className="relative z-10 space-y-1">
        <h2 className="text-th-h1 font-bold">
          {slide.headline ?? "ยามศึกเราร่วมรบ"}
        </h2>
        <p
          className="text-th-h2 font-semibold"
          style={{ color: theme.accentPrimary }}
        >
          {slide.subline ?? "โอโห สุดยอดดด!"}
        </p>
      </div>

      <TrophyRibbonSvg
        theme={theme}
        className="relative z-10 w-full max-w-[340px]"
      />

      <div className="relative z-10 -rotate-6 space-y-1">
        <p className="max-w-full truncate text-6xl font-black tracking-tight tabular-nums">
          {formatWrapNumber(animated)}
        </p>
        <p
          className="text-th-h2 inline-block rounded-full px-5 py-1 font-bold"
          style={{
            backgroundColor: theme.accentSecondary,
            color: theme.background,
          }}
        >
          คะแนนเกม
        </p>
      </div>
    </div>
  );
}
