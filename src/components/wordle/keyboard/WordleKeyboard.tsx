"use client";

import { useEffect, useRef } from "react";
import { Delete } from "lucide-react";
import type { WordleLetterResult } from "@/types/wordle";

export const WORDLE_KEYBOARD_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
] as const;

export interface WordleKeyboardProps {
  /** Best-known evaluated result per uppercase A-Z letter (correct > present > absent). */
  keyStates?: Readonly<Record<string, WordleLetterResult>>;
  /** Enables ENTER button and hardware Enter key; false until the current word is full. */
  canSubmit: boolean;
  /** Locks all keys (e.g. while submitting or after a daily word is answered/closed). */
  disabled?: boolean;
  /** Enables desktop hardware keyboard A-Z, Backspace, and Enter support (default true). */
  enableHardwareKeyboard?: boolean;
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  className?: string;
}

const KEY_STATE_CLASSES: Record<WordleLetterResult | "unused", string> = {
  unused: "bg-plain-cream text-base-black hover:bg-plain-cream/90",
  correct: "bg-status-success text-plain-cream hover:bg-status-success/90",
  present: "bg-neon-yellow text-background-900 hover:bg-neon-yellow/90",
  absent: "bg-base-muted text-plain-cream hover:bg-base-muted/90",
};

const KEY_STATE_SR_LABELS: Record<WordleLetterResult, string> = {
  correct: "ถูกต้อง",
  present: "มีในคำตอบแต่ผิดตำแหน่ง",
  absent: "ไม่มีในคำตอบ",
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/**
 * On-screen QWERTY Wordle keyboard matching Figma (IT-215) with desktop hardware
 * keyboard support (A-Z only, Backspace, Enter) and best-known key coloring.
 */
export function WordleKeyboard({
  keyStates = {},
  canSubmit,
  disabled = false,
  enableHardwareKeyboard = true,
  onLetter,
  onBackspace,
  onSubmit,
  className = "",
}: WordleKeyboardProps) {
  const handlersRef = useRef({
    onLetter,
    onBackspace,
    onSubmit,
    canSubmit,
    disabled,
  });

  useEffect(() => {
    handlersRef.current = {
      onLetter,
      onBackspace,
      onSubmit,
      canSubmit,
      disabled,
    };
  }, [onLetter, onBackspace, onSubmit, canSubmit, disabled]);

  useEffect(() => {
    if (!enableHardwareKeyboard) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const current = handlersRef.current;
      if (current.disabled) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      if (event.key === "Backspace") {
        event.preventDefault();
        current.onBackspace();
        return;
      }

      if (event.key === "Enter") {
        if (current.canSubmit) {
          event.preventDefault();
          current.onSubmit();
        }
        return;
      }

      if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        current.onLetter(event.key.toUpperCase());
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enableHardwareKeyboard]);

  const renderLetterKey = (letter: string) => {
    const state = keyStates[letter];
    const colorClass = KEY_STATE_CLASSES[state ?? "unused"];
    const ariaLabel = state
      ? `ตัวอักษร ${letter} (${KEY_STATE_SR_LABELS[state]})`
      : `ตัวอักษร ${letter}`;

    return (
      <button
        key={letter}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        data-key={letter}
        data-key-state={state ?? "unused"}
        onClick={() => onLetter(letter)}
        className={`flex h-[52px] min-w-0 flex-1 items-center justify-center rounded-[5px] text-[16px] leading-none font-medium shadow-sm transition select-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${colorClass}`}
      >
        {letter}
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="แป้นพิมพ์ Wordle"
      className={`flex w-full max-w-[368px] flex-col gap-[5px] sm:max-w-[440px] ${className}`}
    >
      {/* Row 1: Q - P (10 keys) */}
      <div className="flex w-full items-center gap-[3px]">
        {WORDLE_KEYBOARD_ROWS[0].map(renderLetterKey)}
      </div>

      {/* Row 2: A - L (9 keys, indented symmetrically per Figma) */}
      <div className="flex w-full items-center gap-[3px] px-[4.8%]">
        {WORDLE_KEYBOARD_ROWS[1].map(renderLetterKey)}
      </div>

      {/* Row 3: ENTER + Z - M + Backspace (exact Figma 1.53:1 side key ratio) */}
      <div className="flex w-full items-center gap-[3px]">
        <button
          type="button"
          disabled={disabled || !canSubmit}
          aria-label="ส่งคำตอบ"
          data-key="ENTER"
          onClick={onSubmit}
          className="bg-plain-cream text-base-black hover:bg-plain-cream/90 flex h-[52px] min-w-0 flex-[1.53] items-center justify-center rounded-[5px] px-1 text-[11px] font-semibold tracking-tight shadow-sm transition select-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 sm:text-[13px]"
        >
          ENTER
        </button>

        {WORDLE_KEYBOARD_ROWS[2].map(renderLetterKey)}

        <button
          type="button"
          disabled={disabled}
          aria-label="ลบตัวอักษร"
          data-key="BACKSPACE"
          onClick={onBackspace}
          className="bg-plain-cream text-base-black hover:bg-plain-cream/90 flex h-[52px] min-w-0 flex-[1.53] items-center justify-center rounded-[5px] shadow-sm transition select-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Delete className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
