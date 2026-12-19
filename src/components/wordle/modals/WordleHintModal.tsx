"use client";

import { Lock } from "lucide-react";
import { WordleOrnateCard } from "../screens/WordleOrnateCard";

export interface WordleHintModalProps {
  open: boolean;
  title?: string;
  hint: string | null;
  lockedMessage?: string;
  onClose: () => void;
}

/**
 * Hint modal matching Figma frame `872:4586`.
 */
export function WordleHintModal({
  open,
  title = "Hint",
  hint,
  lockedMessage = "คำใบ้จะเปิดให้ดูตั้งแต่เวลา 18:00 น. เป็นต้นไป",
  onClose,
}: WordleHintModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wordle-hint-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081738]/70 p-3 backdrop-blur-xs"
    >
      <WordleOrnateCard variant="compact">
        <div className="flex w-full flex-1 flex-col items-center justify-center gap-4 text-center">
          <h2
            id="wordle-hint-title"
            className="text-[28px] font-semibold text-[#80329f]"
          >
            {title}
          </h2>

          {hint ? (
            <div className="w-full rounded-2xl border border-[#e1c3fd] bg-white/85 px-5 py-5 text-[16px] leading-relaxed font-medium text-[#7f26ba] shadow-inner">
              {hint}
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-[#e1c3fd] bg-white/75 px-5 py-5 text-sm text-[#914fac]">
              <Lock className="h-6 w-6 text-[#80329f]" aria-hidden="true" />
              <p>{lockedMessage}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 inline-flex h-[36px] min-w-[84px] items-center justify-center rounded-full bg-gradient-to-b from-[#f3d2fe] to-[#e2a0f8] px-6 text-[14px] font-semibold text-[#7f26ba] shadow-sm transition hover:brightness-95 active:scale-95"
        >
          ปิด
        </button>
      </WordleOrnateCard>
    </div>
  );
}
