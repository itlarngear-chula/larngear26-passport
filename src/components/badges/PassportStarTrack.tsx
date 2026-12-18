"use client";

import { Star } from "lucide-react";

export interface PassportStarTrackProps {
  earnedCount: number;
  totalCount?: number;
  /** When true (B1 new badge), animates the newest star with a golden pop + burst ring. */
  highlightNewest?: boolean;
}

export function PassportStarTrack({
  earnedCount,
  totalCount = 18,
  highlightNewest = false,
}: PassportStarTrackProps) {
  const safeTotal = Math.max(1, totalCount);
  const safeEarned = Math.max(0, Math.min(earnedCount, safeTotal));
  const remaining = Math.max(0, safeTotal - safeEarned);

  return (
    <div className="w-full rounded-[16px] border border-[#dbbcf5]/20 bg-[#0d1439]/80 px-4 py-3.5 text-left">
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-[#feffed]">
            พาสปอร์ตของน้อง
          </p>
          <p className="mt-0.5 text-[11px] text-[#94a3b8]">
            {remaining === 0
              ? "สะสมครบทุกเหรียญแล้ว เก่งมาก!"
              : `อีก ${remaining} เหรียญจะครบเล่ม`}
          </p>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-[28px] leading-none font-bold text-[#feffed]">
            {safeEarned}
          </span>
          <span className="text-xs font-medium text-[#94a3b8]">
            / {safeTotal}
          </span>
        </div>
      </div>

      {/* 18-star progress row */}
      <div
        className="mt-3 flex items-center justify-between gap-0.5"
        aria-label={`สะสมแล้ว ${safeEarned} จาก ${safeTotal} ดาว`}
      >
        {Array.from({ length: safeTotal }, (_, idx) => {
          const isEarned = idx < safeEarned;
          const isNewest = highlightNewest && idx === safeEarned - 1;

          if (isNewest) {
            return (
              <span
                key={idx}
                className="relative flex h-4 w-4 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className="badge-star-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#ffd666]"
                />
                <Star className="badge-star-burst h-4 w-4 fill-[#ffd666] text-[#ffd666]" />
              </span>
            );
          }

          if (isEarned) {
            return (
              <span
                key={idx}
                className="flex h-4 w-4 items-center justify-center"
              >
                <Star className="h-3.5 w-3.5 fill-[#dbbcf5] text-[#dbbcf5]" />
              </span>
            );
          }

          return (
            <span
              key={idx}
              className="flex h-4 w-4 items-center justify-center"
            >
              <Star className="h-3.5 w-3.5 text-[#4d568c]" />
            </span>
          );
        })}
      </div>
    </div>
  );
}
