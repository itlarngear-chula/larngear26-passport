"use client";

import { Check, Clock, Lock, Sparkles } from "lucide-react";
import type { WordleDayNumber, WordleStatusResponse } from "@/types/wordle";
import {
  getBonusButtonLabel,
  getDailyStartButtonLabel,
  getVisibleWordleDays,
} from "./wordle-flow-helpers";
import { WordleOrnateCard } from "./WordleOrnateCard";

export interface WordleStartScreenProps {
  status: WordleStatusResponse;
  selectedDay: WordleDayNumber;
  onSelectDay: (day: WordleDayNumber) => void;
  onStartDaily: () => void;
  onOpenBonus: () => void;
  onBackHome: () => void;
  onOpenHowToPlay: () => void;
}

/**
 * Start screen matching Figma frame `872:4170` plus the 3-day selector bar.
 */
export function WordleStartScreen({
  status,
  selectedDay,
  onSelectDay,
  onStartDaily,
  onOpenBonus,
  onBackHome,
  onOpenHowToPlay,
}: WordleStartScreenProps) {
  const visibleDays = getVisibleWordleDays(status.days);
  const activeDay =
    visibleDays.find((d) => d.day === selectedDay) ?? visibleDays[0];
  const dailyLabel = getDailyStartButtonLabel(activeDay);
  const bonusLabel = getBonusButtonLabel(status.bonus.state);
  const isBonusLocked = status.bonus.state === "locked";

  return (
    <section
      aria-label="หน้าเริ่มต้นเกม Wordle"
      className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 px-3 pb-6"
    >
      <WordleOrnateCard variant="compact">
        <div className="mt-2 text-center text-[#80329f]">
          <p className="text-[22px] leading-snug font-semibold">
            From A-B-C to Z
          </p>
          <p className="text-[20px] leading-snug font-medium">
            ช่วยมาสอนทีว่าคำนี้คือคำอะไร?
          </p>
        </div>

        <div className="mt-4 flex w-full flex-col items-center gap-2.5">
          {/* Pink primary CTA matching Figma 872:4182 */}
          <button
            type="button"
            onClick={onStartDaily}
            className="inline-flex h-[49px] w-[196px] items-center justify-center rounded-full bg-gradient-to-b from-[#ffa9e0] to-[#f660bf] px-6 text-[20px] font-semibold text-white shadow-md transition hover:brightness-95 active:scale-95"
          >
            {dailyLabel}
          </button>

          {/* Mint-to-sky Bonus CTA matching Figma 872:4184 */}
          <button
            type="button"
            onClick={onOpenBonus}
            className={`from-plain-mint to-plain-sky inline-flex h-[49px] w-[196px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-b px-6 text-[19px] font-semibold text-white shadow-md transition hover:brightness-95 active:scale-95 ${
              isBonusLocked ? "opacity-80" : ""
            }`}
          >
            {isBonusLocked ? (
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{bonusLabel}</span>
          </button>
        </div>

        {/* Bottom secondary pills matching Figma 872:4186 & 872:4188 */}
        <div className="mt-4 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-[34px] min-w-[116px] items-center justify-center rounded-full bg-gradient-to-b from-[#e6d5f9] to-[#e2a0f8] px-4 text-[14px] font-medium text-[#7f26ba] shadow-sm transition hover:brightness-95 active:scale-95"
          >
            กลับหน้าหลัก
          </button>
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="inline-flex h-[34px] min-w-[116px] items-center justify-center gap-1 rounded-full bg-gradient-to-b from-[#f2e7d4] to-[#bdb3a0] px-4 text-[14px] font-medium text-[#5e5757] shadow-sm transition hover:brightness-95 active:scale-95"
          >
            <span className="font-bold" aria-hidden="true">
              ⓘ
            </span>
            <span>วิธีเล่น</span>
          </button>
        </div>
      </WordleOrnateCard>

      {/* 3-day pastel ribbon selector matching Wordle Figma CI */}
      <div
        role="tablist"
        aria-label="เลือกคำศัพท์ประจำวัน"
        className="relative grid w-full max-w-[368px] grid-cols-3 gap-1.5 overflow-hidden rounded-[22px] border-2 border-[#dfc0ff] bg-gradient-to-r from-[#fef2fc]/92 via-[#feffed]/92 to-[#dff4ff]/92 p-1.5 shadow-[0_6px_18px_rgba(127,38,186,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md"
      >
        {visibleDays.map((day) => {
          const isSelected = day.day === selectedDay;
          const badgeText =
            day.state === "answered"
              ? day.submission?.isCorrect
                ? "ถูก"
                : "ตอบแล้ว"
              : day.state === "open"
                ? "เปิดแล้ว"
                : day.state === "closed"
                  ? "หมดเวลา"
                  : "ล็อก";

          return (
            <button
              key={day.day}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectDay(day.day)}
              className={`relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-2 text-center transition active:scale-95 ${
                isSelected
                  ? "border border-white/80 bg-gradient-to-b from-[#ffa9e0] to-[#f660bf] text-white shadow-[0_3px_10px_rgba(246,96,191,0.38)]"
                  : "text-[#7f26ba] hover:bg-[#e8d5ff]/55"
              }`}
            >
              <span className="text-xs font-bold">Day {day.day}</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium opacity-90">
                {day.state === "locked" && (
                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {day.state === "answered" && (
                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {day.state === "closed" && (
                  <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                <span>{badgeText}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
