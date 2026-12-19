import {
  deriveWordlePattern,
  getPatternTotalLength,
  type WordlePattern,
} from "@/types/wordle";

export const MAX_WORDLE_ANSWER_LETTERS = 32;
export const MAX_WORDLE_WORD_LETTERS = 11;
export const MAX_WORDLE_HINT_LENGTH = 300;

export interface AdminWordleDraft {
  answer: string;
  hint: string;
  /** Local Asia/Bangkok datetime string `YYYY-MM-DDTHH:mm` (empty for bonus). */
  opensAtLocal: string;
  /** Local Asia/Bangkok datetime string `YYYY-MM-DDTHH:mm` (empty for bonus). */
  closesAtLocal: string;
}

export interface AdminWordleValidationErrors {
  answer?: string;
  hint?: string;
  opensAtLocal?: string;
  closesAtLocal?: string;
}

export interface AdminWordleValidationResult {
  errors: AdminWordleValidationErrors;
  normalizedAnswer: string;
  pattern: WordlePattern;
  totalLetters: number;
}

/** Converts an ISO timestamp into `YYYY-MM-DDTHH:mm` in Asia/Bangkok (+07:00). */
export function toBangkokDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const bangkokDate = new Date(ms + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${bangkokDate.getUTCFullYear()}-${pad(bangkokDate.getUTCMonth() + 1)}-${pad(bangkokDate.getUTCDate())}T${pad(bangkokDate.getUTCHours())}:${pad(bangkokDate.getUTCMinutes())}`;
}

/** Converts a `YYYY-MM-DDTHH:mm` Asia/Bangkok local input into an ISO-8601 `+07:00` string. */
export function fromBangkokDateTimeLocal(local: string): string | null {
  const trimmed = local.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return null;
  const iso = `${trimmed}:00+07:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

export function validateAdminWordleDraft(
  draft: AdminWordleDraft,
  isBonus: boolean,
): AdminWordleValidationResult {
  const errors: AdminWordleValidationErrors = {};
  const normalizedAnswer = draft.answer
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
  const pattern = deriveWordlePattern(normalizedAnswer);
  const totalLetters = getPatternTotalLength(pattern);

  if (!normalizedAnswer) {
    errors.answer = "กรุณากรอกคำตอบ (A-Z และเว้นวรรคเท่านั้น)";
  } else if (!/^[A-Z ]+$/.test(normalizedAnswer)) {
    errors.answer = "คำตอบต้องเป็นตัวอักษรภาษาอังกฤษ A-Z และเว้นวรรคเท่านั้น";
  } else if (totalLetters < 1 || totalLetters > MAX_WORDLE_ANSWER_LETTERS) {
    errors.answer = `ความยาวตัวอักษรรวมต้องอยู่ระหว่าง 1 ถึง ${MAX_WORDLE_ANSWER_LETTERS} ตัว (ตอนนี้ ${totalLetters} ตัว)`;
  } else if (pattern.some((wordLen) => wordLen > MAX_WORDLE_WORD_LETTERS)) {
    const longestWord = Math.max(...pattern);
    errors.answer = `แต่ละคำต้องยาวไม่เกิน ${MAX_WORDLE_WORD_LETTERS} ตัวอักษร เพื่อไม่ให้ล้นจอมือถือ (คำที่ยาวที่สุดตอนนี้ ${longestWord} ตัว)`;
  }

  const trimmedHint = draft.hint.trim();
  if (!trimmedHint) {
    errors.hint = "กรุณากรอกคำใบ้ (Hint)";
  } else if (trimmedHint.length > MAX_WORDLE_HINT_LENGTH) {
    errors.hint = `คำใบ้ต้องไม่เกิน ${MAX_WORDLE_HINT_LENGTH} ตัวอักษร`;
  }

  if (!isBonus) {
    const opensIso = fromBangkokDateTimeLocal(draft.opensAtLocal);
    const closesIso = fromBangkokDateTimeLocal(draft.closesAtLocal);
    if (!opensIso) {
      errors.opensAtLocal = "กรุณาระบุเวลาเปิดคำศัพท์ให้ถูกต้อง";
    }
    if (!closesIso) {
      errors.closesAtLocal = "กรุณาระบุเวลาปิดคำศัพท์ให้ถูกต้อง";
    }
    if (
      opensIso &&
      closesIso &&
      Date.parse(opensIso) >= Date.parse(closesIso)
    ) {
      errors.closesAtLocal = "เวลาปิดต้องช้ากว่าเวลาเปิด";
    }
  }

  return {
    errors,
    normalizedAnswer,
    pattern,
    totalLetters,
  };
}
