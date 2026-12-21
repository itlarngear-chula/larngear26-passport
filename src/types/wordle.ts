/**
 * Shared TypeScript contracts for [12] Wordle Mini Game (IT-12-FE-01 / IT-214).
 * Designed from IT-208, IT-12-BE-02 (IT-210), and IT-12-BE-03 (IT-211) specs
 * so the Wordle UI can be built in mock mode and switch to real APIs via env flag.
 */

export type WordleDayNumber = 1 | 2 | 3 | 4;

export type WordleSlotKey = "day1" | "day2" | "day3" | "day4" | "bonus";

export type KnownWordleDayState = "locked" | "open" | "answered" | "closed";
export type WordleDayState = KnownWordleDayState | "unknown";

export type KnownWordleBonusState = "locked" | "unlocked" | "solved";
export type WordleBonusState = KnownWordleBonusState | "unknown";

export type WordleLetterResult = "correct" | "present" | "absent";

/**
 * Word group lengths for a puzzle answer, e.g. "SEE YOU AT CU" -> [3, 3, 2, 2],
 * "ITIM SKIBIDI" -> [4, 7]. Each tile represents one A-Z letter.
 */
export type WordlePattern = Array<number>;

const KNOWN_DAY_STATES = new Set<KnownWordleDayState>([
  "locked",
  "open",
  "answered",
  "closed",
]);

const KNOWN_BONUS_STATES = new Set<KnownWordleBonusState>([
  "locked",
  "unlocked",
  "solved",
]);

export function isKnownWordleDayState(
  value: unknown,
): value is KnownWordleDayState {
  return (
    typeof value === "string" &&
    KNOWN_DAY_STATES.has(value as KnownWordleDayState)
  );
}

export function isKnownWordleBonusState(
  value: unknown,
): value is KnownWordleBonusState {
  return (
    typeof value === "string" &&
    KNOWN_BONUS_STATES.has(value as KnownWordleBonusState)
  );
}

/** Strips spaces/non-letters and uppercases A-Z for server submission. */
export function normalizeWordleLetters(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, "");
}

/** Derives grouped word lengths from a spaced A-Z answer string. */
export function deriveWordlePattern(answer: string): WordlePattern {
  return answer
    .trim()
    .split(/\s+/)
    .map((group) => group.replace(/[^A-Za-z]/g, "").length)
    .filter((len) => len > 0);
}

export function getPatternTotalLength(pattern: ReadonlyArray<number>): number {
  return pattern.reduce((sum, len) => sum + len, 0);
}

export interface WordleEvaluatedGuess {
  /** Uppercase A-Z letters submitted by the camper (without spaces). */
  guess: string;
  /** Per-letter evaluation aligned 1:1 with `guess`. */
  feedback: Array<WordleLetterResult>;
  isCorrect: boolean;
  submittedAt: string;
}

export interface WordleDayStatus {
  day: WordleDayNumber;
  state: WordleDayState;
  pattern: WordlePattern;
  totalLength: number;
  /** Only populated once the day has opened (18:00 Asia/Bangkok); null when locked. */
  hint: string | null;
  opensAt: string;
  closesAt: string;
  /** True on Day 1 and Day 2 only (per IT-208 Gear rules). */
  awardsGear: boolean;
  /** Populated when the camper has submitted their one answer for this day. */
  submission: WordleEvaluatedGuess | null;
}

export interface WordleBonusStatus {
  state: WordleBonusState;
  pattern: WordlePattern;
  totalLength: number;
  /** Only populated once unlocked (after Day 4 is answered correctly). */
  hint: string | null;
  guesses: Array<WordleEvaluatedGuess>;
  solvedAt: string | null;
}

/** `GET /api/wordle/status` response */
export interface WordleStatusResponse {
  serverNow: string;
  currentDay: WordleDayNumber | null;
  days: Array<WordleDayStatus>;
  bonus: WordleBonusStatus;
}

/** `POST /api/wordle/answer` request */
export interface SubmitWordleAnswerRequest {
  day: WordleDayNumber;
  answer: string;
}

/** `POST /api/wordle/answer` response */
export interface SubmitWordleAnswerResponse {
  day: WordleDayNumber;
  guess: string;
  feedback: Array<WordleLetterResult>;
  isCorrect: boolean;
  submittedAt: string;
  bonusUnlocked: boolean;
}

/** `POST /api/wordle/bonus` request */
export interface SubmitWordleBonusGuessRequest {
  guess: string;
}

/** `POST /api/wordle/bonus` response */
export interface SubmitWordleBonusGuessResponse {
  guess: string;
  feedback: Array<WordleLetterResult>;
  isCorrect: boolean;
  solved: boolean;
  submittedAt: string;
}

/** Admin view of a single Wordle word (`GET /api/admin/wordle/words`) */
export interface AdminWordleWordItem {
  id: string;
  slot: WordleSlotKey;
  day: WordleDayNumber | null;
  isBonus: boolean;
  /** Normalized uppercase answer (A-Z and single spaces between words). */
  answer: string;
  pattern: WordlePattern;
  totalLength: number;
  hint: string;
  opensAt: string | null;
  closesAt: string | null;
  answeredCount: number;
  correctCount: number;
  updatedAt: string;
  updatedBy: string | null;
  /** Campers see the word only once it is published. */
  isPublished: boolean;
}

/** `GET /api/admin/wordle/words` response */
export interface AdminWordleWordListResponse {
  words: Array<AdminWordleWordItem>;
}

/** `PUT /api/admin/wordle/words/:id` request */
export interface AdminUpdateWordleWordRequest {
  answer?: string;
  hint?: string;
  opensAt?: string | null;
  closesAt?: string | null;
  /** Explicit confirmation when editing a word that campers have already answered. */
  confirmAnsweredEdit?: boolean;
  /** true publishes the word to campers, false makes it a draft again. */
  isPublished?: boolean;
}

/** `PUT /api/admin/wordle/words/:id` response */
export interface AdminUpdateWordleWordResponse {
  word: AdminWordleWordItem;
}

export interface AdminWordleHouseDayStat {
  day: WordleDayNumber;
  answeredCount: number;
  correctCount: number;
}

export interface AdminWordleHouseSummaryItem {
  houseId: string;
  houseName: string;
  color: string | null;
  memberCount: number;
  days: Array<AdminWordleHouseDayStat>;
  bonusSolves: number;
}

/** `GET /api/admin/wordle/summary` response (counts only, zero camper PII) */
export interface AdminWordleSummaryResponse {
  totalCampersAnswered: number;
  totalBonusSolves: number;
  houses: Array<AdminWordleHouseSummaryItem>;
}

export type WordleErrorCode =
  | "NOT_OPEN_YET"
  | "ALREADY_ANSWERED"
  | "CLOSED"
  | "BONUS_LOCKED"
  | "INVALID_LENGTH"
  | "WORD_ALREADY_ANSWERED"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "SESSION_EXPIRED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR";

export class WordleApiError extends Error {
  readonly code: WordleErrorCode;
  readonly status: number | null;
  readonly details?: Record<string, string>;
  readonly retryAfter?: number;

  constructor(
    code: WordleErrorCode,
    status: number | null,
    message?: string,
    details?: Record<string, string>,
    retryAfter?: number,
  ) {
    super(message ?? code);
    this.name = "WordleApiError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

const WORDLE_ERROR_MESSAGES: Record<WordleErrorCode, string> = {
  NOT_OPEN_YET: "คำประจำวันนี้ยังไม่เปิดให้เล่น (เปิดเวลา 18:00 น.)",
  ALREADY_ANSWERED: "น้องส่งคำตอบของวันนี้ไปแล้ว (ส่งได้ 1 ครั้งต่อวัน)",
  CLOSED: "หมดเวลาส่งคำตอบของวันนี้แล้ว",
  BONUS_LOCKED: "ต้องตอบคำประจำวันที่ 4 ให้ถูกก่อนจึงจะปลดล็อกโบนัส",
  INVALID_LENGTH: "จำนวนตัวอักษรไม่ตรงกับช่องคำตอบ กรุณาตรวจสอบอีกครั้ง",
  WORD_ALREADY_ANSWERED:
    "คำนี้มีน้องตอบไปแล้ว กรุณายืนยันอีกครั้งหากต้องการแก้ไข",
  VALIDATION_ERROR: "กรุณาตรวจสอบข้อมูลที่กรอกใหม่อีกครั้ง",
  UNAUTHORIZED: "กรุณาเข้าสู่ระบบก่อนเล่นเกม",
  FORBIDDEN: "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้",
  SESSION_EXPIRED: "เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบใหม่",
  NOT_FOUND: "ไม่พบข้อมูลคำศัพท์ที่ต้องการ",
  CONFLICT: "ไม่สามารถดำเนินการได้ในขณะนี้ กรุณาลองใหม่",
  RATE_LIMITED: "ส่งคำตอบถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
  PAYLOAD_TOO_LARGE: "ข้อมูลที่ส่งมีขนาดใหญ่เกินไป",
  INTERNAL_ERROR: "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง",
  NETWORK_ERROR: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ต",
  UNKNOWN_ERROR: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
};

export function getWordleErrorMessage(error: unknown): string {
  if (error instanceof WordleApiError) {
    return (
      WORDLE_ERROR_MESSAGES[error.code] ?? WORDLE_ERROR_MESSAGES.UNKNOWN_ERROR
    );
  }
  return WORDLE_ERROR_MESSAGES.UNKNOWN_ERROR;
}
