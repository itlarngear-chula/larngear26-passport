/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import {
  appendWordleLetter,
  deleteWordleLetter,
  isWordleInputComplete,
} from "@/components/wordle/board/wordle-board-layout";
import { WordleConfirmSubmitModal } from "@/components/wordle/modals/WordleConfirmSubmitModal";
import { WordleHintModal } from "@/components/wordle/modals/WordleHintModal";
import { WordleHowToPlayModal } from "@/components/wordle/modals/WordleHowToPlayModal";
import {
  useSubmitWordleAnswer,
  useSubmitWordleBonusGuess,
  useWordleStatus,
} from "@/hooks/useWordle";
import {
  getPatternTotalLength,
  getWordleErrorMessage,
  WordleApiError,
  type WordleDayNumber,
} from "@/types/wordle";
import {
  formatBangkokTimeLabel,
  formatSpacedWordlePreview,
  resolveInitialWordleDay,
  shouldRefetchWordleStatus,
} from "./wordle-flow-helpers";
import { WordleHeader } from "./WordleHeader";
import { WordlePlayScreen } from "./WordlePlayScreen";
import { WordleStartScreen } from "./WordleStartScreen";

export interface WordleGameFlowProps {
  camperName: string;
  camperAvatarUrl?: string | null;
  onBackToGames: () => void;
  onBackHome: () => void;
}

type ActiveView = "start" | "play";

/**
 * Complete mountable Wordle game flow combining Start, How-to-Play, Hint,
 * Daily Play/Confirm/Result, Bonus Play/Solved, Loading, and Error screens.
 */
export function WordleGameFlow({
  camperName,
  camperAvatarUrl,
  onBackToGames,
  onBackHome,
}: WordleGameFlowProps) {
  const { data: status, isLoading, error, refetch } = useWordleStatus();
  const submitDailyMutation = useSubmitWordleAnswer();
  const submitBonusMutation = useSubmitWordleBonusGuess();

  const [view, setView] = useState<ActiveView>("start");
  const [mode, setMode] = useState<"daily" | "bonus">("daily");
  const [selectedDayOverride, setSelectedDayOverride] =
    useState<WordleDayNumber | null>(null);
  const [input, setInput] = useState("");
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showConfirmDaily, setShowConfirmDaily] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

  // Live countdown when backend returns 429 RATE_LIMITED
  useEffect(() => {
    if (rateLimitSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRateLimitSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [rateLimitSeconds]);

  const selectedDay: WordleDayNumber =
    selectedDayOverride ?? (status ? resolveInitialWordleDay(status) : 1);

  const dayEntry = status?.days.find((d) => d.day === selectedDay);
  const activePattern =
    mode === "bonus"
      ? (status?.bonus.pattern ?? [])
      : (dayEntry?.pattern ?? []);
  const maxLength = getPatternTotalLength(activePattern);

  const handleSelectDay = (day: WordleDayNumber) => {
    setSelectedDayOverride(day);
    setMode("daily");
    setInput("");
    setInlineError(null);
  };

  const handleOpenBonus = () => {
    setMode("bonus");
    setView("play");
    setInput("");
    setInlineError(null);
  };

  const handleLetter = (letter: string) => {
    setInlineError(null);
    setInput((prev) => appendWordleLetter(prev, letter, maxLength));
  };

  const handleBackspace = () => {
    setInlineError(null);
    setInput((prev) => deleteWordleLetter(prev));
  };

  const handleRequestSubmit = () => {
    if (!status || !isWordleInputComplete(input, activePattern)) return;
    setInlineError(null);

    if (mode === "daily") {
      setShowConfirmDaily(true);
      return;
    }

    // Bonus mode submits immediately (unlimited guesses)
    void submitBonusMutation
      .mutateAsync({ guess: input })
      .then(() => {
        setInput("");
      })
      .catch((err: unknown) => {
        if (err instanceof WordleApiError && err.code === "RATE_LIMITED") {
          setRateLimitSeconds(err.retryAfter ?? 5);
        }
        if (shouldRefetchWordleStatus(err)) void refetch();
        setInlineError(getWordleErrorMessage(err));
      });
  };

  const handleConfirmDailySubmit = async () => {
    if (!dayEntry) return;
    try {
      await submitDailyMutation.mutateAsync({
        day: dayEntry.day,
        answer: input,
      });
      setShowConfirmDaily(false);
      setInput("");
    } catch (err) {
      setShowConfirmDaily(false);
      if (err instanceof WordleApiError && err.code === "RATE_LIMITED") {
        setRateLimitSeconds(err.retryAfter ?? 5);
      }
      if (shouldRefetchWordleStatus(err)) void refetch();
      setInlineError(getWordleErrorMessage(err));
    }
  };

  const hintText =
    mode === "bonus" ? (status?.bonus.hint ?? null) : (dayEntry?.hint ?? null);
  const hintLockedMessage =
    mode === "bonus"
      ? "คำใบ้โบนัสจะเปิดเมื่อตอบคำประจำวันที่ 3 ถูกต้อง"
      : dayEntry
        ? `คำใบ้จะเปิดให้ดูตั้งแต่เวลา ${formatBangkokTimeLabel(dayEntry.opensAt)} เป็นต้นไป`
        : "คำใบ้จะเปิดให้ดูตั้งแต่เวลา 18:00 น. เป็นต้นไป";

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#040a1d] sm:p-4">
      <div className="bg-background-800 text-plain-cream relative flex min-h-dvh w-full max-w-[402px] flex-col overflow-hidden sm:min-h-[780px] sm:rounded-[32px] sm:shadow-2xl">
        {/* Starry sky + clouds + mascot Figma backdrop */}
        <img
          src="/images/wordle/bg-sky.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover select-none"
        />

        <WordleHeader
          camperName={camperName}
          camperAvatarUrl={camperAvatarUrl}
          onBackToGames={onBackToGames}
        />

        {/* Loading state (never a blank page) */}
        {isLoading && (
          <div
            role="status"
            className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center"
          >
            <Loader2
              className="text-plain-cream h-9 w-9 animate-spin"
              aria-hidden="true"
            />
            <p className="bg-background-900/65 text-plain-cream rounded-full px-4 py-1.5 text-sm font-medium">
              กำลังโหลดเกม Wordle…
            </p>
          </div>
        )}

        {/* Error state (never a blank page) */}
        {!isLoading && (error || !status) && (
          <div
            role="alert"
            className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center"
          >
            <div className="border-status-error/40 bg-background-900/85 w-full max-w-[330px] rounded-3xl border p-6 backdrop-blur-md">
              <AlertCircle
                className="text-status-error mx-auto h-9 w-9"
                aria-hidden="true"
              />
              <h2 className="text-plain-cream mt-3 text-lg font-bold">
                โหลดข้อมูลเกมไม่สำเร็จ
              </h2>
              <p className="text-plain-sky mt-1.5 text-xs">
                {getWordleErrorMessage(error)}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="bg-plain-lavender text-background-900 mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold transition hover:opacity-90"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>ลองใหม่อีกครั้ง</span>
              </button>
            </div>
          </div>
        )}

        {/* Loaded Start / Play Views */}
        {!isLoading && status && view === "start" && (
          <WordleStartScreen
            status={status}
            selectedDay={selectedDay}
            onSelectDay={handleSelectDay}
            onStartDaily={() => {
              setMode("daily");
              setView("play");
            }}
            onOpenBonus={handleOpenBonus}
            onBackHome={onBackHome}
            onOpenHowToPlay={() => setShowHowToPlay(true)}
          />
        )}

        {!isLoading && status && view === "play" && (
          <WordlePlayScreen
            status={status}
            mode={mode}
            selectedDay={selectedDay}
            input={input}
            isSubmitting={
              submitDailyMutation.isPending || submitBonusMutation.isPending
            }
            inlineError={inlineError}
            rateLimitSeconds={rateLimitSeconds}
            isModalOpen={showConfirmDaily || showHint || showHowToPlay}
            onSelectDay={handleSelectDay}
            onSelectBonus={handleOpenBonus}
            onLetter={handleLetter}
            onBackspace={handleBackspace}
            onRequestSubmit={handleRequestSubmit}
            onOpenHint={() => setShowHint(true)}
            onBackToStart={() => setView("start")}
          />
        )}

        {/* Modals */}
        <WordleHowToPlayModal
          open={showHowToPlay}
          onClose={() => setShowHowToPlay(false)}
        />

        <WordleHintModal
          open={showHint}
          title={mode === "bonus" ? "Bonus Hint" : `Hint วันที่ ${selectedDay}`}
          hint={hintText}
          lockedMessage={hintLockedMessage}
          onClose={() => setShowHint(false)}
        />

        <WordleConfirmSubmitModal
          open={showConfirmDaily}
          day={selectedDay}
          formattedAnswer={formatSpacedWordlePreview(input, activePattern)}
          isSubmitting={submitDailyMutation.isPending}
          onCancel={() => setShowConfirmDaily(false)}
          onConfirm={() => void handleConfirmDailySubmit()}
        />
      </div>
    </div>
  );
}
