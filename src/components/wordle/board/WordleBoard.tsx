"use client";

import { useEffect, useRef } from "react";
import type {
  WordleEvaluatedGuess,
  WordleLetterResult,
  WordlePattern,
} from "@/types/wordle";
import "./wordle-animations.css";
import {
  buildWordleWordGroups,
  resolveWordleTileSize,
  type WordleTileSlot,
} from "./wordle-board-layout";

export interface WordleBoardProps {
  /** Word group lengths, e.g. [9] for ADMISSION, [3, 3, 2, 2] for SEE YOU AT CU. */
  pattern: WordlePattern;
  /** Currently typed A-Z letters for the active input row. */
  currentInput?: string;
  /** Evaluated submission for a single-attempt daily word. */
  submission?: WordleEvaluatedGuess | null;
  /** Previous evaluated guesses for multi-attempt bonus mode (scrollable history). */
  history?: ReadonlyArray<WordleEvaluatedGuess>;
  /** When true, hides the active input row (e.g. daily already answered, closed, or bonus solved). */
  locked?: boolean;
  /** Enables bonus multi-row layout with scrollable guess history. */
  mode?: "daily" | "bonus";
  /** Triggers staggered flip reveal on the latest evaluated row. */
  animateReveal?: boolean;
  className?: string;
}

const TILE_STATE_CLASSES: Record<WordleTileSlot["state"], string> = {
  empty: "bg-plain-cream text-base-black",
  filled: "bg-plain-cream text-base-black ring-2 ring-plain-lavender/80",
  correct: "bg-status-success text-plain-cream",
  present: "bg-neon-yellow text-background-900",
  absent: "bg-base-muted text-plain-cream",
};

const TILE_STATE_SR_LABELS: Record<WordleLetterResult, string> = {
  correct: "ถูกต้อง ตรงตำแหน่ง",
  present: "มีตัวอักษรนี้ แต่ผิดตำแหน่ง",
  absent: "ไม่มีตัวอักษรนี้ในคำตอบ",
};

interface WordleRowProps {
  pattern: WordlePattern;
  letters: string;
  feedback?: ReadonlyArray<WordleLetterResult> | null;
  activeCursorIndex?: number | null;
  compact?: boolean;
  animateReveal?: boolean;
  rowLabel: string;
}

function WordleRow({
  pattern,
  letters,
  feedback,
  activeCursorIndex = null,
  compact = false,
  animateReveal = false,
  rowLabel,
}: WordleRowProps) {
  const groups = buildWordleWordGroups(pattern, letters, feedback);
  const sizeSpec = resolveWordleTileSize(pattern, compact);

  return (
    <div
      role="group"
      aria-label={rowLabel}
      className={`flex w-full flex-wrap items-center justify-center ${sizeSpec.groupGapClass}`}
    >
      {groups.map((group) => (
        <div
          key={group.wordIndex}
          className={`inline-flex flex-nowrap items-center ${sizeSpec.tileGapClass}`}
        >
          {group.slots.map((slot) => {
            const isEvaluated =
              slot.state === "correct" ||
              slot.state === "present" ||
              slot.state === "absent";
            const isCursor =
              !isEvaluated &&
              activeCursorIndex !== null &&
              slot.index === activeCursorIndex;

            const ariaLabel = isEvaluated
              ? `ช่องที่ ${slot.index + 1}: ${slot.letter}, ${TILE_STATE_SR_LABELS[slot.state as WordleLetterResult]}`
              : slot.letter
                ? `ช่องที่ ${slot.index + 1}: ${slot.letter}`
                : `ช่องที่ ${slot.index + 1}: ว่าง`;

            const animClass =
              isEvaluated && animateReveal
                ? "wordle-tile-reveal"
                : slot.state === "filled"
                  ? "wordle-tile-pop"
                  : "";

            return (
              <div
                key={slot.index}
                role="img"
                aria-label={ariaLabel}
                data-tile-state={slot.state}
                style={
                  isEvaluated && animateReveal
                    ? {
                        animationDelay: `${Math.min(slot.index, 14) * 55}ms`,
                      }
                    : undefined
                }
                className={`relative flex shrink-0 items-center justify-center rounded-[5px] leading-none font-semibold shadow-sm transition-colors select-none ${sizeSpec.tileClass} ${TILE_STATE_CLASSES[slot.state]} ${
                  isCursor ? "ring-neon-yellow ring-2" : ""
                } ${animClass}`}
              >
                <span>{slot.letter}</span>
                {/* Subtle non-color indicator dot/check for color-blind accessibility */}
                {slot.state === "correct" && (
                  <span
                    aria-hidden="true"
                    className="bg-plain-cream/90 absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full"
                  />
                )}
                {slot.state === "present" && (
                  <span
                    aria-hidden="true"
                    className="border-background-900/80 absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full border"
                  />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * WordleBoard renders one tile per letter grouped by word (never splitting a word
 * across lines), supporting single-attempt daily puzzles and scrollable multi-attempt
 * bonus puzzles across 5 to 32-letter multi-word answers.
 */
export function WordleBoard({
  pattern,
  currentInput = "",
  submission = null,
  history = [],
  locked = false,
  mode = "daily",
  animateReveal = true,
  className = "",
}: WordleBoardProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const normalizedInput = currentInput.toUpperCase().replace(/[^A-Z]/g, "");
  const totalLetters = pattern.reduce((sum, len) => sum + len, 0);

  // Auto-scroll bonus history to the latest guess when new guesses arrive
  useEffect(() => {
    if (mode !== "bonus") return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [mode, history.length]);

  if (mode === "bonus") {
    const showActiveRow = !locked;
    const isMultiRow = history.length > 0;

    return (
      <div
        className={`flex w-full flex-col items-center gap-3 ${className}`}
        aria-label="กระดานคำโบนัส Wordle"
      >
        {history.length > 0 && (
          <div
            ref={scrollContainerRef}
            className="flex max-h-[240px] w-full flex-col gap-2.5 overflow-y-auto px-1 py-1"
            aria-label="ประวัติการเดาคำโบนัส"
          >
            {history.map((entry, idx) => (
              <WordleRow
                key={`${entry.submittedAt}-${idx}`}
                pattern={pattern}
                letters={entry.guess}
                feedback={entry.feedback}
                compact={isMultiRow}
                animateReveal={animateReveal && idx === history.length - 1}
                rowLabel={`การเดาครั้งที่ ${idx + 1}`}
              />
            ))}
          </div>
        )}

        {showActiveRow && (
          <div className="w-full px-1">
            <WordleRow
              pattern={pattern}
              letters={normalizedInput}
              activeCursorIndex={
                normalizedInput.length < totalLetters
                  ? normalizedInput.length
                  : null
              }
              compact={history.length >= 2}
              rowLabel="ช่องพิมพ์คำตอบโบนัส"
            />
          </div>
        )}
      </div>
    );
  }

  // Daily single-attempt mode
  if (submission) {
    return (
      <div
        className={`flex w-full flex-col items-center ${className}`}
        aria-label="กระดานคำประจำวัน Wordle"
      >
        <WordleRow
          pattern={pattern}
          letters={submission.guess}
          feedback={submission.feedback}
          animateReveal={animateReveal}
          rowLabel="ผลคำตอบประจำวัน"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex w-full flex-col items-center ${className}`}
      aria-label="กระดานคำประจำวัน Wordle"
    >
      <WordleRow
        pattern={pattern}
        letters={normalizedInput}
        activeCursorIndex={
          !locked && normalizedInput.length < totalLetters
            ? normalizedInput.length
            : null
        }
        rowLabel="ช่องพิมพ์คำตอบประจำวัน"
      />
    </div>
  );
}
