"use client";

import { useState } from "react";
import {
  appendWordleLetter,
  computeWordleKeyStates,
  deleteWordleLetter,
  isWordleInputComplete,
} from "@/components/wordle/board/wordle-board-layout";
import { WordleBoard } from "@/components/wordle/board/WordleBoard";
import { WordleKeyboard } from "@/components/wordle/keyboard/WordleKeyboard";
import { evaluateWordleGuess } from "@/mocks/wordle/fixtures";
import {
  deriveWordlePattern,
  getPatternTotalLength,
  type WordleEvaluatedGuess,
} from "@/types/wordle";

interface DemoPreset {
  id: string;
  label: string;
  answer: string;
  mode: "daily" | "bonus";
}

const DEMO_PRESETS: ReadonlyArray<DemoPreset> = [
  { id: "5", label: "5 ตัว (Figma)", answer: "CHAIR", mode: "daily" },
  { id: "7", label: "7 ตัว (NIAOKAI)", answer: "NIAOKAI", mode: "daily" },
  { id: "8", label: "8 ตัว (SIXSEVEN)", answer: "SIXSEVEN", mode: "daily" },
  { id: "9", label: "9 ตัว (ADMISSION)", answer: "ADMISSION", mode: "daily" },
  {
    id: "10",
    label: "10 ตัว (SEE YOU AT CU)",
    answer: "SEE YOU AT CU",
    mode: "daily",
  },
  {
    id: "11",
    label: "11 ตัว Bonus (ITIM SKIBIDI)",
    answer: "ITIM SKIBIDI",
    mode: "bonus",
  },
  {
    id: "32",
    label: "32 ตัว Bonus (4 คำ)",
    answer: "LARNGEAR PASSPORT ENGINEER CAMPFOUR",
    mode: "bonus",
  },
];

export function DevWordleBoardClient() {
  const [presetId, setPresetId] = useState("5");
  const [input, setInput] = useState("");
  const [submission, setSubmission] = useState<WordleEvaluatedGuess | null>(
    null,
  );
  const [history, setHistory] = useState<Array<WordleEvaluatedGuess>>([]);

  const preset =
    DEMO_PRESETS.find((item) => item.id === presetId) ?? DEMO_PRESETS[0];
  const pattern = deriveWordlePattern(preset.answer);
  const maxLength = getPatternTotalLength(pattern);

  const isBonusSolved =
    preset.mode === "bonus" && history.some((entry) => entry.isCorrect);
  const isLocked =
    preset.mode === "daily" ? submission !== null : isBonusSolved;

  const evaluatedGuesses =
    preset.mode === "daily" ? (submission ? [submission] : []) : history;
  const keyStates = computeWordleKeyStates(evaluatedGuesses);
  const canSubmit = !isLocked && isWordleInputComplete(input, pattern);

  const selectPreset = (nextId: string) => {
    setPresetId(nextId);
    setInput("");
    setSubmission(null);
    setHistory([]);
  };

  const handleLetter = (letter: string) => {
    if (isLocked) return;
    setInput((prev) => appendWordleLetter(prev, letter, maxLength));
  };

  const handleBackspace = () => {
    if (isLocked) return;
    setInput((prev) => deleteWordleLetter(prev));
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    const feedback = evaluateWordleGuess(input, preset.answer);
    const evaluated: WordleEvaluatedGuess = {
      guess: input,
      feedback,
      isCorrect: feedback.every((tile) => tile === "correct"),
      submittedAt: new Date().toISOString(),
    };

    if (preset.mode === "daily") {
      setSubmission(evaluated);
    } else {
      setHistory((prev) => [...prev, evaluated]);
      setInput("");
    }
  };

  return (
    <main className="text-plain-cream flex min-h-dvh flex-col items-center justify-center bg-[#040a1d] p-4">
      {/* Preset switcher */}
      <div className="mb-4 flex max-w-[402px] flex-wrap justify-center gap-1.5">
        {DEMO_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectPreset(item.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              item.id === preset.id
                ? "bg-plain-lavender text-background-900"
                : "text-plain-cream/80 bg-white/10 hover:bg-white/20"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 402px phone preview frame matching Figma */}
      <section className="from-background-500 via-background-700 to-background-800 flex min-h-[720px] w-full max-w-[402px] flex-col justify-between rounded-[28px] bg-gradient-to-b px-4 py-8 shadow-2xl">
        <div className="space-y-4">
          <div className="text-plain-sky flex items-center justify-between text-xs">
            <span>
              Pattern: [{pattern.join(", ")}] ({maxLength} ตัว)
            </span>
            <button
              type="button"
              onClick={() => selectPreset(preset.id)}
              className="hover:text-plain-cream underline"
            >
              รีเซ็ต
            </button>
          </div>

          <WordleBoard
            pattern={pattern}
            currentInput={input}
            submission={submission}
            history={history}
            locked={isLocked}
            mode={preset.mode}
          />
        </div>

        <div className="mt-8 flex justify-center">
          <WordleKeyboard
            keyStates={keyStates}
            canSubmit={canSubmit}
            disabled={isLocked}
            onLetter={handleLetter}
            onBackspace={handleBackspace}
            onSubmit={handleSubmit}
          />
        </div>
      </section>
    </main>
  );
}
