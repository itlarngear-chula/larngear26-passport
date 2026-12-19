"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  RefreshCw,
  Save,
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
  } | null>(null);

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

  const executeSave = async (
    word: AdminWordleWordItem,
    draft: AdminWordleDraft,
    normalizedAnswer: string,
    confirmAnsweredEdit: boolean,
  ) => {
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
        },
      });
      clearDraftIfUnchanged(word.id, draft);
      setConfirmAnsweredTarget(null);
      onNotify?.({
        type: "success",
        message: `บันทึกข้อมูล ${getSlotLabel(word)} เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setConfirmAnsweredTarget(null);
      onNotify?.({
        type: "error",
        message: getWordleErrorMessage(err),
      });
    }
  };

  const handleSave = async () => {
    if (!activeWord || !activeDraft) return;
    const { errors, normalizedAnswer } = validateAdminWordleDraft(
      activeDraft,
      activeWord.isBonus,
    );
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      onNotify?.({
        type: "error",
        message: "กรุณาตรวจสอบข้อมูลคำศัพท์ก่อนบันทึก",
      });
      return;
    }

    const answerChanged = normalizedAnswer !== activeWord.answer;
    if (answerChanged && activeWord.answeredCount > 0) {
      setConfirmAnsweredTarget({
        word: activeWord,
        draft: activeDraft,
        normalizedAnswer,
      });
      return;
    }

    await executeSave(activeWord, activeDraft, normalizedAnswer, false);
  };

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
    <div className="text-plain-cream space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold">
            จัดการเกม Wordle (3 วัน + Bonus)
          </h2>
          <p className="text-plain-cream/65 mt-0.5 text-xs">
            แก้ไขคำศัพท์ปริศนา คำใบ้ เวลาเปิด-ปิด (Asia/Bangkok)
            และดูสรุปผลรายบ้าน
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("words")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "words"
                ? "bg-plain-lavender text-background-900"
                : "text-plain-cream bg-white/10 hover:bg-white/15"
            }`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>จัดการคำศัพท์ (5)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("summary")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "summary"
                ? "bg-plain-lavender text-background-900"
                : "text-plain-cream bg-white/10 hover:bg-white/15"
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
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200"
        >
          <span>
            อัปเดตข้อมูลล่าสุดไม่สำเร็จ:{" "}
            {getWordleErrorMessage(wordsQuery.error)}
          </span>
          <button
            type="button"
            onClick={() => void wordsQuery.refetch()}
            className="underline"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Initial loading / error states */}
      {wordsQuery.isLoading && words.length === 0 && (
        <div className="text-plain-cream/70 rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-sm">
          กำลังโหลดรายการคำศัพท์ Wordle…
        </div>
      )}

      {wordsQuery.error && words.length === 0 && (
        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-6 text-center">
          <p className="text-sm text-rose-200">
            {getWordleErrorMessage(wordsQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void wordsQuery.refetch()}
            className="bg-plain-lavender text-background-900 mt-3 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            โหลดใหม่
          </button>
        </div>
      )}

      {/* ===== TAB 1: Manage 3 Daily Words + Bonus ===== */}
      {activeTab === "words" && words.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Word Selector Sidebar */}
          <aside className="space-y-1.5 rounded-2xl border border-white/10 bg-white/5 p-3">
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
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                    isSelected
                      ? "bg-plain-lavender/20 text-plain-cream ring-plain-lavender ring-1"
                      : "text-plain-cream/80 hover:bg-white/10"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {word.isBonus && (
                        <Sparkles
                          className="text-plain-mint h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>{getSlotLabel(word)}</span>
                      {hasUnsaved && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                      )}
                    </div>
                    <p className="text-plain-cream/65 mt-0.5 truncate font-mono text-[11px]">
                      {word.answer}
                    </p>
                  </div>

                  <span className="text-plain-cream/80 shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px]">
                    {word.answeredCount} คน
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Word Editor */}
          {activeWord && activeDraft && (
            <div className="space-y-5 rounded-2xl border border-white/10 bg-[#0d193b] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <span className="text-plain-lavender text-xs font-semibold">
                    {getSlotLabel(activeWord)} · ตอบแล้ว{" "}
                    {activeWord.answeredCount} คน (ถูก {activeWord.correctCount}{" "}
                    คน)
                  </span>
                  <h3 className="mt-0.5 font-mono text-lg font-bold tracking-wider">
                    {activeWord.answer}
                  </h3>
                </div>

                <button
                  type="button"
                  disabled={updateWordMutation.isPending}
                  onClick={() => void handleSave()}
                  className="bg-plain-lavender text-background-900 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {updateWordMutation.isPending
                      ? "กำลังบันทึก…"
                      : "บันทึกคำศัพท์"}
                  </span>
                </button>
              </div>

              {/* Warning banner when campers already answered */}
              {activeWord.answeredCount > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    คำนี้มีน้องส่งคำตอบไปแล้ว{" "}
                    <strong>{activeWord.answeredCount} คน</strong>{" "}
                    หากเปลี่ยนตัวคำตอบระบบจะขอการยืนยันอีกครั้งก่อนบันทึก
                  </p>
                </div>
              )}

              <div className="space-y-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-plain-cream/80 text-xs font-medium">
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
                    className="text-plain-cream focus:border-plain-lavender rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 font-mono text-sm uppercase focus:outline-none"
                  />
                  {validationErrors.answer && (
                    <span className="text-xs text-rose-300">
                      {validationErrors.answer}
                    </span>
                  )}
                </label>

                {/* Live Derived Pattern Preview */}
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                  <div className="text-plain-cream/75 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      ตัวอย่างการจัดช่องคำตอบ (Pattern:{" "}
                      <code className="text-plain-lavender font-mono">
                        [{previewPattern.join(", ")}]
                      </code>
                      )
                    </span>
                    <span
                      className={`font-mono ${
                        previewTotalLetters > MAX_WORDLE_ANSWER_LETTERS
                          ? "font-bold text-rose-300"
                          : "text-plain-cream/70"
                      }`}
                    >
                      {previewTotalLetters}/{MAX_WORDLE_ANSWER_LETTERS} ตัว
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-2">
                    {previewGroups.length === 0 ? (
                      <span className="text-xs text-white/40">
                        พิมพ์คำตอบเพื่อดูตัวอย่างช่อง
                      </span>
                    ) : (
                      previewGroups.map((group, gIdx) => (
                        <div
                          key={`${group}-${gIdx}`}
                          className="inline-flex flex-nowrap gap-1"
                        >
                          {Array.from(group).map((ch, cIdx) => (
                            <span
                              key={`${gIdx}-${cIdx}`}
                              className="bg-plain-cream text-background-900 flex h-7 w-7 items-center justify-center rounded font-mono text-xs font-bold"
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
                  <span className="text-plain-cream/80 text-xs font-medium">
                    คำใบ้ (Hint)
                  </span>
                  <textarea
                    rows={3}
                    value={activeDraft.hint}
                    onChange={(e) =>
                      updateDraftField(activeWord, "hint", e.target.value)
                    }
                    className="text-plain-cream focus:border-plain-lavender rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm focus:outline-none"
                  />
                  {validationErrors.hint && (
                    <span className="text-xs text-rose-300">
                      {validationErrors.hint}
                    </span>
                  )}
                </label>

                {activeWord.isBonus ? (
                  <p className="border-plain-mint/25 bg-plain-mint/10 text-plain-mint rounded-xl border px-3.5 py-2.5 text-xs">
                    คำโบนัสไม่ใช้เวลาเปิด-ปิดแบบรายวัน
                    แต่จะปลดล็อกอัตโนมัติให้น้องที่ตอบคำประจำวันที่ 3 ถูกต้อง
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-plain-cream/80 text-xs font-medium">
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
                        className="text-plain-cream focus:border-plain-lavender rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm focus:outline-none"
                      />
                      {validationErrors.opensAtLocal && (
                        <span className="text-xs text-rose-300">
                          {validationErrors.opensAtLocal}
                        </span>
                      )}
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-plain-cream/80 text-xs font-medium">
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
                        className="text-plain-cream focus:border-plain-lavender rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm focus:outline-none"
                      />
                      {validationErrors.closesAtLocal && (
                        <span className="text-xs text-rose-300">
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
            <div className="text-plain-cream/70 rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-sm">
              กำลังโหลดสรุปผลรายบ้าน…
            </div>
          )}

          {summaryQuery.error && !summaryQuery.data && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-6 text-center">
              <p className="text-sm text-rose-200">
                {getWordleErrorMessage(summaryQuery.error)}
              </p>
              <button
                type="button"
                onClick={() => void summaryQuery.refetch()}
                className="bg-plain-lavender text-background-900 mt-3 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {summaryQuery.data && (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0d193b] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-plain-cream/75 text-xs">
                  ตอบคำประจำวันรวม{" "}
                  <strong className="text-plain-lavender">
                    {summaryQuery.data.totalCampersAnswered.toLocaleString()}
                  </strong>{" "}
                  คน · ผ่าน Bonus รวม{" "}
                  <strong className="text-plain-mint">
                    {summaryQuery.data.totalBonusSolves.toLocaleString()}
                  </strong>{" "}
                  คน (ไม่แสดงชื่อน้อง)
                </p>
                <button
                  type="button"
                  onClick={() => void summaryQuery.refetch()}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs hover:bg-white/15"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>รีเฟรช</span>
                </button>
              </div>

              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="text-plain-cream/65 border-b border-white/10">
                    <th className="py-2 pr-3 font-semibold">บ้าน</th>
                    <th className="px-2 py-2 text-center font-semibold">
                      สมาชิก
                    </th>
                    <th className="px-2 py-2 text-center font-semibold">
                      Day 1 (ถูก/ตอบ)
                    </th>
                    <th className="px-2 py-2 text-center font-semibold">
                      Day 2 (ถูก/ตอบ)
                    </th>
                    <th className="px-2 py-2 text-center font-semibold">
                      Day 3 (ถูก/ตอบ)
                    </th>
                    <th className="text-plain-mint py-2 pl-3 text-right font-semibold">
                      Bonus ผ่าน
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {summaryQuery.data.houses.map((house) => (
                    <tr key={house.houseId} className="hover:bg-white/5">
                      <td className="py-2.5 pr-3 font-semibold">
                        <span className="inline-flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: house.color ?? "#dbbcf5",
                            }}
                          />
                          <span>{house.houseName}</span>
                        </span>
                      </td>
                      <td className="text-plain-cream/80 px-2 py-2.5 text-center tabular-nums">
                        {house.memberCount}
                      </td>
                      {([1, 2, 3] as const).map((dayNum) => {
                        const stat = house.days.find((d) => d.day === dayNum);
                        return (
                          <td
                            key={dayNum}
                            className="text-plain-cream/90 px-2 py-2.5 text-center tabular-nums"
                          >
                            <span className="text-status-success font-semibold">
                              {stat?.correctCount ?? 0}
                            </span>
                            <span className="text-plain-cream/45">
                              /{stat?.answeredCount ?? 0}
                            </span>
                          </td>
                        );
                      })}
                      <td className="text-plain-mint py-2.5 pl-3 text-right font-bold tabular-nums">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="text-plain-cream w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#0d193b] p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-300">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h3
                id="wordle-admin-confirm-title"
                className="text-base font-bold"
              >
                ยืนยันแก้ไขคำที่มีน้องตอบไปแล้ว?
              </h3>
            </div>
            <p className="text-plain-cream/85 mt-3 text-sm leading-relaxed">
              <strong>{getSlotLabel(confirmAnsweredTarget.word)}</strong>{" "}
              มีน้องส่งคำตอบไปแล้ว{" "}
              <strong>{confirmAnsweredTarget.word.answeredCount} คน</strong>{" "}
              การเปลี่ยนคำตอบเป็น{" "}
              <code className="text-plain-lavender rounded bg-white/10 px-1.5 py-0.5 font-mono">
                {confirmAnsweredTarget.normalizedAnswer}
              </code>{" "}
              อาจทำให้ผลคะแนนของน้องก่อนหน้าไม่สอดคล้องกับคำใหม่
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={updateWordMutation.isPending}
                onClick={() => setConfirmAnsweredTarget(null)}
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold hover:bg-white/20"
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
                  )
                }
                className="text-background-900 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold hover:bg-amber-300 disabled:opacity-50"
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
