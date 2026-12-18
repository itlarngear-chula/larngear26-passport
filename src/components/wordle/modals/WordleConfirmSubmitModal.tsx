"use client";

import { AlertTriangle } from "lucide-react";
import { WordleOrnateCard } from "../screens/WordleOrnateCard";

export interface WordleConfirmSubmitModalProps {
  open: boolean;
  day: number;
  formattedAnswer: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation dialog shown before submitting the one-time daily Wordle answer
 * so campers clearly understand they only get 1 attempt per day.
 */
export function WordleConfirmSubmitModal({
  open,
  day,
  formattedAnswer,
  isSubmitting,
  onCancel,
  onConfirm,
}: WordleConfirmSubmitModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wordle-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081738]/75 p-3 backdrop-blur-xs"
    >
      <WordleOrnateCard variant="compact">
        <div className="flex w-full flex-1 flex-col items-center justify-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f660bf]/15 text-[#c02685]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>

          <h2
            id="wordle-confirm-title"
            className="text-[22px] font-bold text-[#80329f]"
          >
            ยืนยันส่งคำตอบวันที่ {day}?
          </h2>

          <div className="w-full rounded-2xl border border-[#e1c3fd] bg-white/90 px-4 py-3 font-mono text-xl font-bold tracking-[0.16em] text-[#081738] shadow-inner">
            {formattedAnswer}
          </div>

          <p className="text-xs leading-relaxed text-[#914fac]">
            คำประจำวันส่งได้{" "}
            <strong className="font-bold">เพียง 1 ครั้งเท่านั้น</strong>{" "}
            เมื่อส่งแล้วจะไม่สามารถแก้ไขหรือส่งใหม่ได้
          </p>
        </div>

        <div className="mt-4 flex w-full flex-col gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="inline-flex h-[44px] w-full items-center justify-center rounded-full bg-gradient-to-b from-[#ffa9e0] to-[#f660bf] px-5 text-[16px] font-semibold text-white shadow-sm transition hover:brightness-95 active:scale-95 disabled:opacity-60"
          >
            {isSubmitting ? "กำลังส่งคำตอบ…" : "ยืนยันส่งคำตอบ"}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="inline-flex h-[36px] w-full items-center justify-center rounded-full bg-gradient-to-b from-[#f2e7d4] to-[#bdb3a0] px-5 text-[14px] font-semibold text-[#5a5353] shadow-sm transition hover:brightness-95 active:scale-95 disabled:opacity-60"
          >
            กลับไปตรวจอีกครั้ง
          </button>
        </div>
      </WordleOrnateCard>
    </div>
  );
}
