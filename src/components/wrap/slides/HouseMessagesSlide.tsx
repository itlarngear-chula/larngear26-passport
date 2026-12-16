"use client";

import { ChristmasTreeSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapHouseMessagesSlide } from "@/types/wrap";
import { useCountUp } from "./useCountUp";

export function HouseMessagesSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapHouseMessagesSlide>) {
  const count = slide.count ?? 0;
  const animated = useCountUp(count, isActive, reducedMotion);

  return (
    <div
      className="relative flex h-full w-full items-center overflow-hidden px-6 pt-16 pb-10"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <ChristmasTreeSvg
        theme={theme}
        className="pointer-events-none absolute bottom-8 -left-8 h-[72%] w-auto opacity-95"
      />

      <div className="relative z-10 ml-auto flex max-w-[220px] flex-col items-end text-right">
        <p className="text-th-h2 leading-snug font-bold">
          {slide.label ?? "จดหมายที่ฝากไว้"}
        </p>
        <p
          className="mt-3 max-w-full truncate text-7xl leading-none font-black tracking-tight tabular-nums"
          style={{ color: theme.accentPrimary }}
        >
          {formatWrapNumber(animated)}
        </p>
        <p className="text-th-h2 mt-2 font-semibold opacity-90">
          {slide.unit ?? "ฉบับ"}
        </p>
      </div>
    </div>
  );
}
