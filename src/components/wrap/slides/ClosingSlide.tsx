"use client";

import { ConstellationSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapClosingSlide } from "@/types/wrap";

export function ClosingSlide({
  slide,
  theme,
  onReplay,
  onClose,
}: WrapSlideRenderProps<WrapClosingSlide>) {
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden pt-20 text-center"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <div className="space-y-1 px-6">
        <h2 className="text-th-h1 font-bold">
          {slide.title ?? "จากดาวคนละดวง"}
        </h2>
        <p
          className="text-th-h1 font-bold"
          style={{ color: theme.accentPrimary }}
        >
          {slide.subtitle ?? "สู่กลุ่มดาวเดียวกัน"}
        </p>
      </div>

      <ConstellationSvg
        theme={theme}
        className="mx-auto my-auto w-full max-w-[350px] px-4"
      />

      {/* Bottom arched card matching Figma frame 6-1 */}
      <div
        className="relative rounded-t-[48%] px-6 pt-12 pb-10"
        style={{
          background: `linear-gradient(180deg, ${theme.surface} 0%, #3F3F95 100%)`,
        }}
      >
        <p className="text-body-lg mx-auto max-w-[260px] leading-relaxed font-medium">
          {slide.message ?? "ขอบคุณที่มาเป็นส่วนหนึ่ง ของเรื่องราวของเรา"}
        </p>

        <div className="mx-auto mt-6 flex max-w-[320px] gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReplay();
            }}
            className="text-button flex-1 rounded-full px-4 py-3 font-semibold shadow-sm transition hover:opacity-90"
            style={{
              backgroundColor: "#FEFFED",
              color: theme.background,
            }}
          >
            ดูอีกครั้ง
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="text-button flex-1 rounded-full px-4 py-3 font-semibold shadow-sm transition hover:opacity-90"
            style={{
              backgroundColor: theme.accentPrimary,
              color: theme.background,
            }}
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    </div>
  );
}
