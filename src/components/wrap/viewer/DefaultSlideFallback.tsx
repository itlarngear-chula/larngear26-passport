"use client";

import { useState } from "react";
import type { WrapSlideRenderProps } from "./types";

/**
 * Minimal structural fallback renderer used when `WrapViewer` runs standalone
 * (for example on `/dev/wrap-viewer` before FE-03 registers the Figma slides).
 */
export function DefaultSlideFallback({
  slide,
  theme,
  onNext,
  onReplay,
  onClose,
  onLockNavigation,
}: WrapSlideRenderProps) {
  const [letterOpened, setLetterOpened] = useState(false);

  if (slide.type === "cover") {
    return (
      <div className="flex h-full flex-col items-center justify-between px-6 py-16 text-center">
        <div className="mt-10">
          <p className="text-en-display font-bold tracking-wider">
            {slide.title ?? "LARNGEAR 26 WRAP"}
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          className="text-body rounded-full bg-white/10 px-5 py-2.5 backdrop-blur-xs"
          style={{ color: theme.accentPrimary }}
        >
          {slide.swipeHint ?? "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา"}
        </button>
      </div>
    );
  }

  if (slide.type === "staff_letter") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 px-6 text-center">
        {!letterOpened ? (
          <>
            <p className="text-th-h2">
              {slide.teaser ?? "4 วันอาจดูสั้น แต่สำหรับพี่ มันมีความหมายมากนะ"}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLetterOpened(true);
                onLockNavigation(false);
              }}
              className="text-button rounded-2xl px-6 py-4 font-semibold"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.background,
              }}
            >
              {slide.tapHint ?? "แตะเพื่อเปิดอ่านจดหมาย"}
            </button>
          </>
        ) : (
          <div className="rounded-2xl bg-white/10 p-6 backdrop-blur-xs">
            <p className="text-body-lg whitespace-pre-line">{slide.text}</p>
            <p
              className="text-body mt-4 font-medium"
              style={{ color: theme.accentPrimary }}
            >
              {slide.signoff}
            </p>
          </div>
        )}
      </div>
    );
  }

  if (slide.type === "closing") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 px-6 text-center">
        <h2 className="text-th-h1">{slide.title ?? "จากดาวคนละดวง"}</h2>
        <p className="text-th-h2" style={{ color: theme.accentPrimary }}>
          {slide.subtitle ?? "สู่กลุ่มดาวเดียวกัน"}
        </p>
        <div className="mt-4 flex w-full max-w-xs gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReplay();
            }}
            className="text-button flex-1 rounded-full bg-white/15 px-4 py-3 font-semibold"
          >
            ดูอีกครั้ง
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="text-button flex-1 rounded-full px-4 py-3 font-semibold"
            style={{
              backgroundColor: theme.accentPrimary,
              color: theme.background,
            }}
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <span
        className="text-caption rounded-full px-3 py-1 uppercase"
        style={{ backgroundColor: `${theme.accentPrimary}26` }}
      >
        {slide.type}
      </span>
      <p className="text-th-h1">
        {slide.type === "camp_intro" &&
          `${slide.days} วัน · บ้าน${slide.houseName}`}
        {slide.type === "badges" && `${slide.count ?? 0} Badges`}
        {slide.type === "game_score" &&
          `${(slide.points ?? 0).toLocaleString("en-US")} ${slide.unit ?? "คะแนนเกม"}`}
        {slide.type === "house_messages" &&
          `${(slide.count ?? 0).toLocaleString("en-US")} ฉบับ`}
      </p>
    </div>
  );
}
