"use client";

import {
  CheckCircle2,
  Clock,
  Lightbulb,
  Lock,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  computeWordleKeyStates,
  isWordleInputComplete,
} from "@/components/wordle/board/wordle-board-layout";
import { WordleBoard } from "@/components/wordle/board/WordleBoard";
import { WordleKeyboard } from "@/components/wordle/keyboard/WordleKeyboard";
import type { WordleDayNumber, WordleStatusResponse } from "@/types/wordle";
import {
  formatBangkokTimeLabel,
  getVisibleWordleDays,
} from "./wordle-flow-helpers";

export interface WordlePlayScreenProps {
  status: WordleStatusResponse;
  mode: "daily" | "bonus";
  selectedDay: WordleDayNumber;
  input: string;
  isSubmitting: boolean;
  inlineError: string | null;
  rateLimitSeconds: number;
  isModalOpen?: boolean;
  onSelectDay: (day: WordleDayNumber) => void;
  onSelectBonus: () => void;
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onRequestSubmit: () => void;
  onOpenHint: () => void;
  onBackToStart: () => void;
}

/**
 * Interactive Play + Result + Bonus screen matching Figma frames
 * `872:4191`, `872:4287`, `872:4389`, and `872:4491`.
 */
export function WordlePlayScreen({
  status,
  mode,
  selectedDay,
  input,
  isSubmitting,
  inlineError,
  rateLimitSeconds,
  isModalOpen = false,
  onSelectDay,
  onSelectBonus,
  onLetter,
  onBackspace,
  onRequestSubmit,
  onOpenHint,
  onBackToStart,
}: WordlePlayScreenProps) {
  const dayEntry =
    status.days.find((d) => d.day === selectedDay) ?? status.days[0];
  const isBonus = mode === "bonus";

  const activePattern = isBonus
    ? status.bonus.pattern
    : (dayEntry?.pattern ?? []);
  const hintText = isBonus ? status.bonus.hint : (dayEntry?.hint ?? null);
  const isHintLocked = !hintText;

  const isDailyReady = !isBonus && dayEntry?.state === "open";
  const isDailyAnswered =
    !isBonus &&
    (dayEntry?.state === "answered" || Boolean(dayEntry?.submission));
  const isDailyLocked = !isBonus && dayEntry?.state === "locked";
  const isDailyClosed = !isBonus && dayEntry?.state === "closed";

  const isBonusLocked = isBonus && status.bonus.state === "locked";
  const isBonusSolved = isBonus && status.bonus.state === "solved";
  const isBonusPlayable = isBonus && status.bonus.state === "unlocked";

  const isBoardLocked = isBonus
    ? !isBonusPlayable || isSubmitting
    : !isDailyReady || isSubmitting;

  const evaluatedGuesses = isBonus
    ? status.bonus.guesses
    : dayEntry?.submission
      ? [dayEntry.submission]
      : [];

  const keyStates = computeWordleKeyStates(evaluatedGuesses);
  const canSubmit =
    !isBoardLocked &&
    rateLimitSeconds <= 0 &&
    isWordleInputComplete(input, activePattern);

  return (
    <section
      aria-label={
        isBonus ? "หน้าเล่นคำโบนัส Wordle" : "หน้าเล่นคำประจำวัน Wordle"
      }
      className="relative z-10 flex flex-1 flex-col items-center justify-between gap-4 px-4 pt-1 pb-5"
    >
      {/* Top day + bonus pastel ribbon selector matching Wordle Figma CI */}
      <div className="relative flex w-full max-w-[368px] items-center justify-between gap-1 overflow-hidden rounded-full border-2 border-[#dfc0ff] bg-gradient-to-r from-[#fef2fc]/92 via-[#feffed]/92 to-[#dff4ff]/92 p-1.5 shadow-[0_6px_18px_rgba(127,38,186,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md">
        {/* Subtle CI sparkle accents along the ribbon */}
        <svg
          aria-hidden="true"
          viewBox="0 0 368 44"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          preserveAspectRatio="none"
        >
          <path
            d="M8 22 H360"
            stroke="#d8b4fe"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <path
            d="M12 8 L13.5 11.5 L17 13 L13.5 14.5 L12 18 L10.5 14.5 L7 13 L10.5 11.5 Z"
            fill="#f9eb4c"
          />
          <path
            d="M356 26 L357.2 29 L360.2 30.2 L357.2 31.4 L356 34.4 L354.8 31.4 L351.8 30.2 L354.8 29 Z"
            fill="#c084fc"
          />
        </svg>

        {getVisibleWordleDays(status.days).map((d) => {
          const active = !isBonus && d.day === selectedDay;
          const statusDotClass =
            d.state === "answered"
              ? d.submission?.isCorrect
                ? "bg-status-success"
                : "bg-amber-400"
              : d.state === "open"
                ? "bg-[#f660bf]"
                : "bg-[#b89fd4]";

          return (
            <button
              key={d.day}
              type="button"
              onClick={() => onSelectDay(d.day)}
              className={`relative z-10 inline-flex flex-1 items-center justify-center gap-1 rounded-full px-2 py-1.5 text-xs font-bold transition active:scale-95 ${
                active
                  ? "border border-white/80 bg-gradient-to-b from-[#ffa9e0] to-[#f660bf] text-white shadow-[0_3px_10px_rgba(246,96,191,0.4)]"
                  : "text-[#7f26ba] hover:bg-[#e8d5ff]/55"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#fff6a8]" : statusDotClass}`}
              />
              <span>D{d.day}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onSelectBonus}
          className={`relative z-10 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
            isBonus
              ? "border border-white/80 bg-gradient-to-b from-[#aef2e5] to-[#7ec4e8] text-[#083852] shadow-[0_3px_10px_rgba(126,196,232,0.45)]"
              : "border border-[#b8e5f5] bg-[#d8f3fc]/70 text-[#265f82] hover:bg-[#c5ecfa]"
          }`}
        >
          {status.bonus.state === "locked" ? (
            <Lock className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3 w-3" aria-hidden="true" />
          )}
          <span>Bonus</span>
        </button>
      </div>

      {/* Main Board & Status Area */}
      <div className="flex w-full flex-1 flex-col items-center justify-center gap-4">
        {/* Non-ready state cards (never a blank page) */}
        {isDailyLocked && dayEntry && (
          <div className="border-plain-lavender/40 bg-background-900/80 text-plain-cream w-full max-w-[340px] rounded-2xl border p-5 text-center backdrop-blur-md">
            <Lock
              className="text-plain-lavender mx-auto h-8 w-8"
              aria-hidden="true"
            />
            <h2 className="mt-2 text-lg font-bold">
              คำประจำวันที่ {dayEntry.day} ยังไม่เปิดให้เล่น
            </h2>
            <p className="text-plain-sky mt-1 text-xs">
              เปิดให้ทายและดูคำใบ้ตั้งแต่เวลา{" "}
              {formatBangkokTimeLabel(dayEntry.opensAt)} เป็นต้นไป
            </p>
            <button
              type="button"
              onClick={onBackToStart}
              className="bg-plain-lavender/20 text-plain-lavender hover:bg-plain-lavender/30 mt-4 rounded-full px-4 py-1.5 text-xs font-semibold"
            >
              กลับหน้าเริ่มเกม
            </button>
          </div>
        )}

        {isDailyClosed && dayEntry && (
          <div className="bg-background-900/80 text-plain-cream w-full max-w-[340px] rounded-2xl border border-amber-300/40 p-5 text-center backdrop-blur-md">
            <Clock
              className="mx-auto h-8 w-8 text-amber-300"
              aria-hidden="true"
            />
            <h2 className="mt-2 text-lg font-bold">
              หมดเวลาส่งคำตอบวันที่ {dayEntry.day} แล้ว
            </h2>
            <p className="text-plain-sky mt-1 text-xs">
              คำประจำวันปิดรับคำตอบเวลา{" "}
              {formatBangkokTimeLabel(dayEntry.closesAt)}
            </p>
            <button
              type="button"
              onClick={onBackToStart}
              className="text-plain-cream mt-4 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              กลับหน้าเริ่มเกม
            </button>
          </div>
        )}

        {isBonusLocked && (
          <div className="border-plain-mint/40 bg-background-900/80 text-plain-cream w-full max-w-[340px] rounded-2xl border p-5 text-center backdrop-blur-md">
            <Lock
              className="text-plain-mint mx-auto h-8 w-8"
              aria-hidden="true"
            />
            <h2 className="mt-2 text-lg font-bold">คำโบนัสยังไม่ปลดล็อก</h2>
            <p className="text-plain-sky mt-1 text-xs">
              ตอบคำประจำวันที่ 3 ให้ถูกต้องก่อน เพื่อปลดล็อกด่านโบนัสพิเศษ
              (ทายได้ไม่จำกัดจำนวนครั้ง)
            </p>
            <button
              type="button"
              onClick={() => onSelectDay(3)}
              className="bg-plain-mint/20 text-plain-mint hover:bg-plain-mint/30 mt-4 rounded-full px-4 py-1.5 text-xs font-semibold"
            >
              ไปดูคำประจำวันที่ 3
            </button>
          </div>
        )}

        {/* Active / Answered / Solved Board */}
        {!isDailyLocked && !isDailyClosed && !isBonusLocked && (
          <>
            <WordleBoard
              pattern={activePattern}
              currentInput={input}
              submission={!isBonus ? (dayEntry?.submission ?? null) : null}
              history={isBonus ? status.bonus.guesses : []}
              locked={isBoardLocked}
              mode={mode}
            />

            {/* Daily one-attempt reminder while open */}
            {isDailyReady && dayEntry && (
              <p className="bg-background-900/65 text-plain-cream/90 rounded-full px-3.5 py-1 text-xs backdrop-blur-xs">
                วันที่ {dayEntry.day} · ส่งคำตอบได้ 1 ครั้งเท่านั้น
                {dayEntry.awardsGear ? " · มีคะแนน Gear ให้บ้าน" : ""}
              </p>
            )}

            {/* Daily Result Banner (correct / wrong) */}
            {isDailyAnswered && dayEntry?.submission && (
              <div
                role="status"
                className={`w-full max-w-[356px] rounded-2xl border p-3.5 text-center backdrop-blur-md ${
                  dayEntry.submission.isCorrect
                    ? "border-status-success/50 bg-status-success/20 text-plain-cream"
                    : "bg-background-900/80 text-plain-cream border-white/20"
                }`}
              >
                <div className="flex items-center justify-center gap-2 text-base font-bold">
                  {dayEntry.submission.isCorrect ? (
                    <>
                      <CheckCircle2
                        className="text-status-success h-5 w-5"
                        aria-hidden="true"
                      />
                      <span>เก่งมาก! ตอบถูกต้อง</span>
                    </>
                  ) : (
                    <>
                      <XCircle
                        className="h-5 w-5 text-amber-300"
                        aria-hidden="true"
                      />
                      <span>ยังไม่ถูกในรอบนี้ (ส่งครบ 1/1 ครั้งแล้ว)</span>
                    </>
                  )}
                </div>
                <p className="text-plain-sky mt-1 text-xs">
                  {dayEntry.submission.isCorrect && dayEntry.day === 3
                    ? "ปลดล็อกด่าน Bonus แล้ว! กดปุ่ม Bonus ด้านบนเพื่อเล่นได้เลย"
                    : dayEntry.submission.isCorrect && dayEntry.awardsGear
                      ? "ระบบจะคำนวณคะแนน Gear 10,000 คะแนนให้บ้านของคุณโดยอัตโนมัติ"
                      : "กลับมาทายคำศัพท์ใหม่ได้ในวันถัดไปเวลา 18:00 น."}
                </p>
                {dayEntry.submission.isCorrect && dayEntry.day === 3 && (
                  <button
                    type="button"
                    onClick={onSelectBonus}
                    className="from-plain-mint to-plain-sky text-background-900 mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b px-4 py-1.5 text-xs font-bold shadow-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>ไปเล่นคำโบนัสเลย</span>
                  </button>
                )}
              </div>
            )}

            {/* Bonus Solved Banner */}
            {isBonusSolved && (
              <div
                role="status"
                className="border-status-success/50 bg-status-success/20 text-plain-cream w-full max-w-[356px] rounded-2xl border p-3.5 text-center backdrop-blur-md"
              >
                <div className="flex items-center justify-center gap-2 text-base font-bold">
                  <Trophy
                    className="text-neon-yellow h-5 w-5"
                    aria-hidden="true"
                  />
                  <span>สุดยอด! ผ่านคำโบนัสเรียบร้อยแล้ว</span>
                </div>
                <p className="text-plain-cream/85 mt-1 text-xs">
                  ใช้ทั้งหมด {status.bonus.guesses.length} ครั้งในการไขปริศนา
                </p>
              </div>
            )}

            {/* Bonus Unlimited Guesses Hint */}
            {isBonusPlayable && rateLimitSeconds <= 0 && !inlineError && (
              <p className="bg-background-900/65 text-plain-mint rounded-full px-3.5 py-1 text-xs backdrop-blur-xs">
                ด่านโบนัส · ทายได้ไม่จำกัดครั้ง (ทายไปแล้ว{" "}
                {status.bonus.guesses.length} ครั้ง)
              </p>
            )}

            {/* Rate-limit countdown banner */}
            {rateLimitSeconds > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300/40 bg-amber-500/20 px-4 py-2 text-center text-xs font-medium text-amber-100"
              >
                ส่งคำตอบถี่เกินไป กรุณารออีก {rateLimitSeconds}{" "}
                วินาทีแล้วลองใหม่
              </div>
            )}

            {/* Inline API error banner */}
            {inlineError && rateLimitSeconds <= 0 && (
              <div
                role="alert"
                className="border-status-error/50 bg-status-error/20 rounded-xl border px-4 py-2 text-center text-xs font-medium text-rose-100"
              >
                {inlineError}
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Keyboard + Hint Button (exact Figma 872:4284 / 872:4491) */}
      <div className="flex w-full flex-col items-center gap-3.5">
        {!isDailyLocked && !isDailyClosed && !isBonusLocked && (
          <WordleKeyboard
            keyStates={keyStates}
            canSubmit={canSubmit && !isModalOpen}
            disabled={isBoardLocked || isModalOpen}
            enableHardwareKeyboard={!isBoardLocked && !isModalOpen}
            onLetter={onLetter}
            onBackspace={onBackspace}
            onSubmit={onRequestSubmit}
          />
        )}

        <button
          type="button"
          onClick={onOpenHint}
          className="inline-flex h-[49px] w-[184px] items-center justify-center gap-2 rounded-full border-2 border-[#fff8c9] bg-gradient-to-b from-[#fff3a8] via-[#f9eb4c] to-[#f2b830] px-6 text-[20px] font-bold text-[#081738] shadow-[0_6px_18px_rgba(249,235,76,0.45)] transition hover:brightness-105 active:scale-95"
        >
          {isHintLocked ? (
            <Lock
              className="h-5 w-5 shrink-0 text-[#081738]"
              aria-hidden="true"
            />
          ) : (
            <Lightbulb
              className="h-5 w-5 shrink-0 text-[#081738]"
              aria-hidden="true"
            />
          )}
          <span>Hint</span>
        </button>
      </div>
    </section>
  );
}
