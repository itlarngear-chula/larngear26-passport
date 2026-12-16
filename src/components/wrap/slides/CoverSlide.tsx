"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapCoverSlide } from "@/types/wrap";

export function CoverSlide({
  slide,
  theme,
  reducedMotion,
  onNext,
}: WrapSlideRenderProps<WrapCoverSlide>) {
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-7 pt-24 pb-12"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      {/* Top title block matching Figma frame 1-1 */}
      <div className="relative z-10 space-y-1">
        <p className="text-en-h1 font-extrabold tracking-widest">LARNGEAR</p>
        <p className="text-en-display text-6xl font-black tracking-tight">26</p>
        <p
          className="text-en-display text-6xl font-black tracking-wide"
          style={{ color: theme.accentPrimary }}
        >
          WRAP
        </p>
        {slide.title && slide.title !== "LARNGEAR 26 WRAP" && (
          <p className="text-body-lg pt-2 opacity-85">{slide.title}</p>
        )}
      </div>

      {/* Bottom glowing gradient arc matching Figma frame 1-1 */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -bottom-32 -left-24 h-[52%] rounded-t-[100%] opacity-95"
        style={{
          background: `linear-gradient(160deg, ${theme.gradientFrom} 0%, ${theme.gradientTo} 65%, ${theme.background} 100%)`,
        }}
      />

      {/* Swipe-up CTA */}
      <div className="relative z-10 flex flex-col items-center gap-2 text-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          className="flex flex-col items-center gap-1.5 rounded-full px-5 py-2 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          style={{ color: theme.background }}
        >
          <span
            aria-hidden
            className={reducedMotion ? "text-xl" : "animate-bounce text-xl"}
          >
            ⌃
          </span>
          <span className="text-body font-semibold">
            {slide.swipeHint ?? "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา"}
          </span>
        </button>
      </div>
    </div>
  );
}
