"use client";

import { useEffect, useState } from "react";
import "@/styles/admin-theme.css";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  RefreshCw,
  EyeOff,
  Save,
  Send,
  Sparkles,
} from "lucide-react";
import {
  useAdminUpdateWordleWord,
  useAdminWordleSummary,
  useAdminWordleWords,
} from "@/hooks/useAdminWordle";
import {
  deriveWordlePattern,
  getPatternTotalLength,
  getWordleErrorMessage,
  type AdminWordleWordItem,
} from "@/types/wordle";
import {
  fromBangkokDateTimeLocal,
  MAX_WORDLE_ANSWER_LETTERS,
  MAX_WORDLE_WORD_LETTERS,
  toBangkokDateTimeLocal,
  validateAdminWordleDraft,
  type AdminWordleDraft,
  type AdminWordleValidationErrors,
} from "./wordle-admin-validation";
import {
  getWordleWordStatus,
  type WordleWordState,
} from "./wordle-word-status";

export interface AdminWordleNotification {
  type: "success" | "error";
  message: string;
}

export interface AdminWordlePanelProps {
  /** Callback prop for host dashboard toast/banner notifications. */
  onNotify?: (notification: AdminWordleNotification) => void;
}

type AdminWordleTab = "words" | "summary";

function toDraft(word: AdminWordleWordItem): AdminWordleDraft {
  return {
    answer: word.answer,
    hint: word.hint,
    opensAtLocal: toBangkokDateTimeLocal(word.opensAt),
    closesAtLocal: toBangkokDateTimeLocal(word.closesAt),
  };
}

const STATUS_CHIP: Record<WordleWordState, string> = {
  open: "border-[var(--admin-success-border)] bg-[var(--admin-success-soft)] text-[var(--admin-success)]",
  scheduled:
    "border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] text-[var(--admin-warning)]",
  closed:
    "border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-[var(--admin-ink-muted)]",
  bonus:
    "border-[var(--admin-info-border)] bg-[var(--admin-info-soft)] text-[var(--admin-info)]",
  draft:
    "border-dashed border-[var(--admin-border-strong)] bg-[var(--admin-surface)] text-[var(--admin-ink-secondary)]",
};

/** What campers see after Save or Publish, by the word's current state. */
const ACTION_NOTE: Partial<Record<WordleWordState, string>> = {
  draft: "บันทึกเก็บเป็นฉบับร่างไว้ก่อน กด Publish เมื่อพร้อมให้น้องเห็น",
  open: "เผยแพร่แล้วและเปิดให้เล่นอยู่ บันทึกแล้วน้องจะเห็นทันที",
  scheduled: "เผยแพร่แล้ว น้องจะเห็นเมื่อถึงเวลาเปิด",
  bonus: "เผยแพร่แล้ว ปลดล็อกเมื่อน้องตอบ Day 3 ถูก",
};

/** The current time, refreshed every 30 s so statuses flip on their own. */
function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function getSlotLabel(word: AdminWordleWordItem): string {
  return word.isBonus ? "Bonus Word" : `Day ${word.day ?? 1}`;
}

/**
 * Mountable Admin panel for [12] Wordle (IT-12-FE-05 / IT-218).
 * Contains no route or dashboard shell so [07] can mount it directly.
 */
export function AdminWordlePanel({ onNotify }: AdminWordlePanelProps) {
  const wordsQuery = useAdminWordleWords();
  const summaryQuery = useAdminWordleSummary();
  const updateWordMutation = useAdminUpdateWordleWord();

  const [activeTab, setActiveTab] = useState<AdminWordleTab>("words");
  const now = useNow();
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [draftByWordId, setDraftByWordId] = useState<
    Record<string, AdminWordleDraft>
  >({});
  const [validationErrors, setValidationErrors] =
    useState<AdminWordleValidationErrors>({});
  const [confirmAnsweredTarget, setConfirmAnsweredTarget] = useState<{
    word: AdminWordleWordItem;
    draft: AdminWordleDraft;
    normalizedAnswer: string;
    publish: boolean | undefined;
  } | null>(null);
  const [isSavingAll, setIsSavingAll] = useState(false);

  const words = (wordsQuery.data?.words ?? []).filter(
    (w) => w.isBonus || (w.day !== null && w.day <= 3),
  );
  const activeWord =
    words.find((w) => w.id === selectedWordId) ?? words[0] ?? null;
  const activeDraft = activeWord
    ? (draftByWordId[activeWord.id] ?? toDraft(activeWord))
    : null;

  const updateDraftField = <K extends keyof AdminWordleDraft>(
    word: AdminWordleWordItem,
    field: K,
    value: AdminWordleDraft[K],
  ) => {
    setDraftByWordId((prev) => {
      const base = prev[word.id] ?? toDraft(word);
      return {
        ...prev,
        [word.id]: { ...base, [field]: value },
      };
    });
    const key: keyof AdminWordleValidationErrors = field;
    if (validationErrors[key]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const clearDraftIfUnchanged = (
    wordId: string,
    savedDraft: AdminWordleDraft,
  ) => {
    setDraftByWordId((prev) => {
      if (prev[wordId] !== savedDraft) return prev;
      const next = { ...prev };
      delete next[wordId];
      return next;
    });
  };

  /**
   * Saves one word. publish true or false also publishes or unpublishes it;
   * undefined keeps its publish state. Returns whether it worked.
   */
  const executeSave = async (
    word: AdminWordleWordItem,
    draft: AdminWordleDraft,
    normalizedAnswer: string,
    confirmAnsweredEdit: boolean,
    publish: boolean | undefined,
    notify = true,
  ): Promise<boolean> => {
    try {
      const opensAt = word.isBonus
        ? null
        : fromBangkokDateTimeLocal(draft.opensAtLocal);
      const closesAt = word.isBonus
        ? null
        : fromBangkokDateTimeLocal(draft.closesAtLocal);

      await updateWordMutation.mutateAsync({
        wordId: word.id,
        patch: {
          answer: normalizedAnswer,
          hint: draft.hint.trim(),
          opensAt,
          closesAt,
          ...(confirmAnsweredEdit ? { confirmAnsweredEdit: true } : {}),
          ...(publish === undefined ? {} : { isPublished: publish }),
        },
      });
      clearDraftIfUnchanged(word.id, draft);
      setConfirmAnsweredTarget(null);
      if (notify) {
        const label = getSlotLabel(word);
        onNotify?.({
          type: "success",
          message:
            publish === true
              ? `Publish ${label} แล้ว น้องจะเห็นตามเวลาเปิด-ปิด`
              : publish === false
                ? `ยกเลิกเผยแพร่ ${label} แล้ว น้องจะไม่เห็นคำนี้`
                : `บันทึก ${label} เรียบร้อยแล้ว`,
        });
      }
      return true;
    } catch (err) {
      setConfirmAnsweredTarget(null);
      onNotify?.({
        type: "error",
        message: `${getSlotLabel(word)}: ${getWordleErrorMessage(err)}`,
      });
      return false;
    }
  };

  /**
   * Validates one word's draft. Returns the normalized answer, or null after
   * showing the errors (or the confirmation dialog) for that word.
   */
  const prepareSave = (
    word: AdminWordleWordItem,
    draft: AdminWordleDraft,
    publish: boolean | undefined,
  ): string | null => {
    const { errors, normalizedAnswer } = validateAdminWordleDraft(
      draft,
      word.isBonus,
    );
    if (Object.keys(errors).length > 0) {
      setSelectedWordId(word.id);
      setValidationErrors(errors);
      onNotify?.({
        type: "error",
        message: `กรุณาตรวจสอบข้อมูล ${getSlotLabel(word)} ก่อนบันทึก`,
      });
      return null;
    }
    if (normalizedAnswer !== word.answer && word.answeredCount > 0) {
      setSelectedWordId(word.id);
      setConfirmAnsweredTarget({ word, draft, normalizedAnswer, publish });
      return null;
    }
    return normalizedAnswer;
  };

  /** Publish or unpublish the open word, saving its edits first. */
  const handlePublish = async (publish: boolean) => {
    if (!activeWord || !activeDraft) return;
    const normalizedAnswer = prepareSave(activeWord, activeDraft, publish);
    if (normalizedAnswer === null) return;
    await executeSave(
      activeWord,
      activeDraft,
      normalizedAnswer,
      false,
      publish,
    );
  };

  /** Save every word with unsaved edits; publish states stay as they are. */
  const handleSaveAll = async () => {
    const pending = words.filter((w) => draftByWordId[w.id]);
    if (pending.length === 0) return;
    setIsSavingAll(true);
    let saved = 0;
    try {
      for (const word of pending) {
        const draft = draftByWordId[word.id];
        const normalizedAnswer = prepareSave(word, draft, undefined);
        if (normalizedAnswer === null) return;
        const ok = await executeSave(
          word,
          draft,
          normalizedAnswer,
          false,
          undefined,
          false,
        );
        if (!ok) return;
        saved += 1;
      }
    } finally {
      setIsSavingAll(false);
      if (saved > 0) {
        onNotify?.({
          type: "success",
          message: `บันทึกแล้ว ${saved} คำ`,
        });
      }
    }
  };

  const unsavedCount = words.filter((w) => draftByWordId[w.id]).length;
  const isBusy = updateWordMutation.isPending || isSavingAll;

  // Live pattern preview while typing answer
  const previewAnswer = activeDraft
    ? activeDraft.answer.trim().replace(/\s+/g, " ").toUpperCase()
    : "";
  const previewPattern = deriveWordlePattern(previewAnswer);
  const previewTotalLetters = getPatternTotalLength(previewPattern);
  const previewGroups = previewAnswer
    ? previewAnswer.split(" ").filter(Boolean)
    : [];

  return (
    <div className="space-y-6 text-[var(--admin-ink)]">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--admin-ink)]">
            จัดการเกม Wordle (3 วัน + Bonus)
          </h2>
          <p className="mt-1 text-sm text-[var(--admin-ink-muted)]">
            แก้ไขคำศัพท์ปริศนา คำใบ้ เวลาเปิด-ปิด (Asia/Bangkok)
            และดูสรุปผลรายบ้าน
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("words")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeTab === "words"
                ? "bg-[var(--admin-sidebar-bg)] text-[var(--admin-sidebar-ink)] shadow-xs"
                : "border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-ink-secondary)] hover:bg-[var(--admin-surface-hover)]"
            }`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>จัดการคำศัพท์ ({words.length || 4})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("summary")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeTab === "summary"
                ? "bg-[var(--admin-sidebar-bg)] text-[var(--admin-sidebar-ink)] shadow-xs"
                : "border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-ink-secondary)] hover:bg-[var(--admin-surface-hover)]"
            }`}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>สรุปผลรายบ้าน</span>
          </button>
        </div>
      </div>

      {/* Non-blocking background refetch warning */}
      {wordsQuery.error && words.length > 0 && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] px-4 py-2.5 text-xs text-[var(--admin-warning)]"
        >
          <span>
            อัปเดตข้อมูลล่าสุดไม่สำเร็จ:{" "}
            {getWordleErrorMessage(wordsQuery.error)}
          </span>
          <button
            type="button"
            onClick={() => void wordsQuery.refetch()}
            className="font-semibold underline"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Initial loading / error states */}
      {wordsQuery.isLoading && words.length === 0 && (
        <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-8 text-center text-sm text-[var(--admin-ink-muted)] shadow-xs">
          กำลังโหลดรายการคำศัพท์ Wordle…
        </div>
      )}

      {wordsQuery.error && words.length === 0 && (
        <div className="rounded-2xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--admin-danger)]">
            {getWordleErrorMessage(wordsQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void wordsQuery.refetch()}
            className="mt-3 rounded-xl bg-[var(--admin-primary)] px-4 py-2 text-xs font-semibold text-[var(--admin-primary-ink)] hover:bg-[var(--admin-primary-hover)]"
          >
            โหลดใหม่
          </button>
        </div>
      )}

      {/* ===== TAB 1: Manage 3 Daily Words + Bonus ===== */}
      {activeTab === "words" && words.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-[268px_1fr]">
          {/* Word Selector Sidebar */}
          <aside className="space-y-2 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3.5 shadow-xs">
            <p className="px-2 pb-1 text-xs font-bold tracking-wide text-[var(--admin-ink-muted)] uppercase">
              ชุดคำศัพท์ ({words.length})
            </p>
            {words.map((word) => {
              const isSelected = activeWord?.id === word.id;
              const hasUnsaved = Boolean(draftByWordId[word.id]);
              return (
                <button
                  key={word.id}
                  type="button"
                  onClick={() => {
                    setSelectedWordId(word.id);
                    setValidationErrors({});
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                    isSelected
                      ? "border-[var(--admin-primary-border)] bg-[var(--admin-primary-soft)] text-[var(--admin-ink)] shadow-xs"
                      : "border-transparent bg-[var(--admin-surface-subtle)] text-[var(--admin-ink-secondary)] hover:bg-[var(--admin-surface-hover)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-[var(--admin-ink)]">
                      {word.isBonus && (
                        <Sparkles
                          className="h-3.5 w-3.5 text-[var(--admin-primary)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{getSlotLabel(word)}</span>
                      {hasUnsaved && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--admin-warning)]" />
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--admin-ink-muted)]">
                      {word.answer}
                    </p>
                    <WordStatusChip word={word} now={now} short />
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isSelected
                        ? "bg-[var(--admin-surface)] text-[var(--admin-primary)]"
                        : "bg-[var(--admin-surface)] text-[var(--admin-ink-muted)]"
                    }`}
                  >
                    {word.answeredCount} คน
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Word Editor */}
          {activeWord && activeDraft && (
            <div className="space-y-5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--admin-border-subtle)] pb-4">
                <div>
                  <span className="text-xs font-semibold text-[var(--admin-primary)]">
                    {getSlotLabel(activeWord)} · ตอบแล้ว{" "}
                    {activeWord.answeredCount} คน (ถูก {activeWord.correctCount}{" "}
                    คน)
                  </span>
                  <h3 className="mt-0.5 font-mono text-xl font-extrabold tracking-wider text-[var(--admin-ink)]">
                    {activeWord.answer}
                  </h3>
                  <WordStatusChip word={activeWord} now={now} />
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      disabled={isBusy || unsavedCount === 0}
                      onClick={() => void handleSaveAll()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-4 py-2 text-xs font-semibold text-[var(--admin-ink)] shadow-xs transition hover:bg-[var(--admin-surface-hover)] disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isSavingAll
                          ? "กำลังบันทึก…"
                          : unsavedCount > 0
                            ? `บันทึกทั้งหมด (${unsavedCount})`
                            : "บันทึกทั้งหมด"}
                      </span>
                    </button>
                    {activeWord.isPublished ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePublish(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] px-4 py-2 text-xs font-semibold text-[var(--admin-danger)] shadow-xs transition hover:opacity-90 disabled:opacity-50"
                      >
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                        <span>ยกเลิกเผยแพร่</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePublish(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--admin-primary)] px-4 py-2 text-xs font-semibold text-[var(--admin-primary-ink)] shadow-xs transition hover:bg-[var(--admin-primary-hover)] disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>Publish</span>
                      </button>
                    )}
                  </div>
                  {ACTION_NOTE[getWordleWordStatus(activeWord, now).state] && (
                    <p className="max-w-64 text-right text-[11px] text-[var(--admin-ink-muted)]">
                      {ACTION_NOTE[getWordleWordStatus(activeWord, now).state]}
                    </p>
                  )}
                </div>
              </div>

              {/* Warning banner when campers already answered */}
              {activeWord.answeredCount > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-3.5 text-xs text-[var(--admin-warning)]">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-[var(--admin-ink)]">
                    คำนี้มีน้องส่งคำตอบไปแล้ว{" "}
                    <strong>{activeWord.answeredCount} คน</strong>{" "}
                    หากเปลี่ยนตัวคำตอบระบบจะขอการยืนยันอีกครั้งก่อนบันทึก
                  </p>
                </div>
              )}

              <div className="space-y-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--admin-ink-secondary)]">
                    คำตอบ (A-Z และเว้นวรรคระหว่างคำเท่านั้น, คำละไม่เกิน{" "}
                    {MAX_WORDLE_WORD_LETTERS} ตัว และรวมสูงสุด{" "}
                    {MAX_WORDLE_ANSWER_LETTERS} ตัวอักษร)
                  </span>
                  <input
                    type="text"
                    value={activeDraft.answer}
                    onChange={(e) =>
                      updateDraftField(activeWord, "answer", e.target.value)
                    }
                    placeholder="เช่น SEE YOU AT CU"
                    className="rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 py-2.5 font-mono text-sm font-semibold text-[var(--admin-ink)] uppercase focus:border-[var(--admin-primary)] focus:outline-none"
                  />
                  {validationErrors.answer && (
                    <span className="text-xs font-medium text-[var(--admin-danger)]">
                      {validationErrors.answer}
                    </span>
                  )}
                </label>

                {/* Live Derived Pattern Preview */}
                <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--admin-ink-secondary)]">
                    <span>
                      ตัวอย่างการจัดช่องคำตอบ (Pattern:{" "}
                      <code className="font-mono font-semibold text-[var(--admin-primary)]">
                        [{previewPattern.join(", ")}]
                      </code>
                      )
                    </span>
                    <span
                      className={`font-mono ${
                        previewTotalLetters > MAX_WORDLE_ANSWER_LETTERS
                          ? "font-bold text-[var(--admin-danger)]"
                          : "text-[var(--admin-ink-muted)]"
                      }`}
                    >
                      {previewTotalLetters}/{MAX_WORDLE_ANSWER_LETTERS} ตัว
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
                    {previewGroups.length === 0 ? (
                      <span className="text-xs text-[var(--admin-ink-faint)]">
                        พิมพ์คำตอบเพื่อดูตัวอย่างช่อง
                      </span>
                    ) : (
                      previewGroups.map((group, gIdx) => (
                        <div
                          key={`${group}-${gIdx}`}
                          className="inline-flex flex-nowrap gap-1.5"
                        >
                          {Array.from(group).map((ch, cIdx) => (
                            <span
                              key={`${gIdx}-${cIdx}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--admin-sidebar-bg)] font-mono text-xs font-bold text-[var(--admin-sidebar-ink)] shadow-xs"
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[var(--admin-ink-secondary)]">
                    คำใบ้ (Hint)
                  </span>
                  <textarea
                    rows={3}
                    value={activeDraft.hint}
                    onChange={(e) =>
                      updateDraftField(activeWord, "hint", e.target.value)
                    }
                    className="rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 py-2.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
                  />
                  {validationErrors.hint && (
                    <span className="text-xs font-medium text-[var(--admin-danger)]">
                      {validationErrors.hint}
                    </span>
                  )}
                </label>

                {activeWord.isBonus ? (
                  <p className="rounded-xl border border-[var(--admin-info-border)] bg-[var(--admin-info-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--admin-info)]">
                    คำโบนัสไม่ใช้เวลาเปิด-ปิดแบบรายวัน
                    แต่จะปลดล็อกอัตโนมัติให้น้องที่ตอบคำประจำวันที่ 3 ถูกต้อง
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[var(--admin-ink-secondary)]">
                        เวลาเปิดให้เล่น &amp; ดู Hint (Asia/Bangkok)
                      </span>
                      <input
                        type="datetime-local"
                        value={activeDraft.opensAtLocal}
                        onChange={(e) =>
                          updateDraftField(
                            activeWord,
                            "opensAtLocal",
                            e.target.value,
                          )
                        }
                        className="rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 py-2.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
                      />
                      {validationErrors.opensAtLocal && (
                        <span className="text-xs font-medium text-[var(--admin-danger)]">
                          {validationErrors.opensAtLocal}
                        </span>
                      )}
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[var(--admin-ink-secondary)]">
                        เวลาปิดรับคำตอบ (Asia/Bangkok)
                      </span>
                      <input
                        type="datetime-local"
                        value={activeDraft.closesAtLocal}
                        onChange={(e) =>
                          updateDraftField(
                            activeWord,
                            "closesAtLocal",
                            e.target.value,
                          )
                        }
                        className="rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 py-2.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
                      />
                      {validationErrors.closesAtLocal && (
                        <span className="text-xs font-medium text-[var(--admin-danger)]">
                          {validationErrors.closesAtLocal}
                        </span>
                      )}
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== TAB 2: Per-House Summary (Zero Camper PII) ===== */}
      {activeTab === "summary" && (
        <div className="space-y-4">
          {summaryQuery.isLoading && !summaryQuery.data && (
            <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-8 text-center text-sm text-[var(--admin-ink-muted)] shadow-xs">
              กำลังโหลดสรุปผลรายบ้าน…
            </div>
          )}

          {summaryQuery.error && !summaryQuery.data && (
            <div className="rounded-2xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--admin-danger)]">
                {getWordleErrorMessage(summaryQuery.error)}
              </p>
              <button
                type="button"
                onClick={() => void summaryQuery.refetch()}
                className="mt-3 rounded-xl bg-[var(--admin-primary)] px-4 py-2 text-xs font-semibold text-[var(--admin-primary-ink)] hover:bg-[var(--admin-primary-hover)]"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {summaryQuery.data && (
            <div className="overflow-x-auto rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--admin-ink-secondary)]">
                  ตอบคำประจำวันรวม{" "}
                  <strong className="text-[var(--admin-primary)]">
                    {summaryQuery.data.totalCampersAnswered.toLocaleString()}
                  </strong>{" "}
                  คน · ผ่าน Bonus รวม{" "}
                  <strong className="text-[var(--admin-success)]">
                    {summaryQuery.data.totalBonusSolves.toLocaleString()}
                  </strong>{" "}
                  คน (ไม่แสดงชื่อน้อง)
                </p>
                <button
                  type="button"
                  onClick={() => void summaryQuery.refetch()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-ink)] transition hover:bg-[var(--admin-surface-hover)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>รีเฟรช</span>
                </button>
              </div>

              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] text-[var(--admin-ink-muted)]">
                    <th className="rounded-tl-lg px-3 py-2.5 font-semibold">
                      บ้าน
                    </th>
                    <th className="px-2 py-2.5 text-center font-semibold">
                      สมาชิก
                    </th>
                    <th className="px-2 py-2.5 text-center font-semibold">
                      Day 1 (ถูก/ตอบ)
                    </th>
                    <th className="px-2 py-2.5 text-center font-semibold">
                      Day 2 (ถูก/ตอบ)
                    </th>
                    <th className="px-2 py-2.5 text-center font-semibold">
                      Day 3 (ถูก/ตอบ)
                    </th>
                    <th className="rounded-tr-lg px-3 py-2.5 text-right font-semibold text-[var(--admin-primary)]">
                      Bonus ผ่าน
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border-subtle)]">
                  {summaryQuery.data.houses.map((house) => (
                    <tr
                      key={house.houseId}
                      className="transition hover:bg-[var(--admin-surface-hover)]"
                    >
                      <td className="px-3 py-3 font-semibold text-[var(--admin-ink)]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                house.color ?? "var(--admin-primary)",
                            }}
                          />
                          <span>{house.houseName}</span>
                        </span>
                      </td>
                      <td className="px-2 py-3 text-center text-[var(--admin-ink-secondary)] tabular-nums">
                        {house.memberCount}
                      </td>
                      {([1, 2, 3] as const).map((dayNum) => {
                        const stat = house.days.find((d) => d.day === dayNum);
                        return (
                          <td
                            key={dayNum}
                            className="px-2 py-3 text-center tabular-nums"
                          >
                            <span className="font-semibold text-[var(--admin-success)]">
                              {stat?.correctCount ?? 0}
                            </span>
                            <span className="text-[var(--admin-ink-faint)]">
                              /{stat?.answeredCount ?? 0}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-3 py-3 text-right font-bold text-[var(--admin-primary)] tabular-nums">
                        {house.bonusSolves}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialog for Editing an Already-Answered Word */}
      {confirmAnsweredTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wordle-admin-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--admin-backdrop)] p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 text-[var(--admin-ink)] shadow-2xl">
            <div className="flex items-center gap-3 text-[var(--admin-warning)]">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h3
                id="wordle-admin-confirm-title"
                className="text-base font-bold text-[var(--admin-ink)]"
              >
                ยืนยันแก้ไขคำที่มีน้องตอบไปแล้ว?
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--admin-ink-secondary)]">
              <strong className="text-[var(--admin-ink)]">
                {getSlotLabel(confirmAnsweredTarget.word)}
              </strong>{" "}
              มีน้องส่งคำตอบไปแล้ว{" "}
              <strong className="text-[var(--admin-ink)]">
                {confirmAnsweredTarget.word.answeredCount} คน
              </strong>{" "}
              การเปลี่ยนคำตอบเป็น{" "}
              <code className="rounded bg-[var(--admin-primary-soft)] px-1.5 py-0.5 font-mono font-semibold text-[var(--admin-primary)]">
                {confirmAnsweredTarget.normalizedAnswer}
              </code>{" "}
              อาจทำให้ผลคะแนนของน้องก่อนหน้าไม่สอดคล้องกับคำใหม่
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={updateWordMutation.isPending}
                onClick={() => setConfirmAnsweredTarget(null)}
                className="rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-4 py-2 text-xs font-semibold text-[var(--admin-ink)] hover:bg-[var(--admin-surface-hover)]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={updateWordMutation.isPending}
                onClick={() =>
                  void executeSave(
                    confirmAnsweredTarget.word,
                    confirmAnsweredTarget.draft,
                    confirmAnsweredTarget.normalizedAnswer,
                    true,
                    confirmAnsweredTarget.publish,
                  )
                }
                className="rounded-xl bg-[var(--admin-warning)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {updateWordMutation.isPending
                  ? "กำลังบันทึก…"
                  : "ยืนยันแก้ไขคำตอบ"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function WordStatusChip({
  word,
  now,
  short = false,
}: {
  word: AdminWordleWordItem;
  now: number;
  short?: boolean;
}) {
  const status = getWordleWordStatus(word, now);
  return (
    <span
      className={`mt-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_CHIP[status.state]}`}
    >
      {status.state === "open" && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[var(--admin-success)]"
        />
      )}
      {short ? status.short : status.detail}
    </span>
  );
}
