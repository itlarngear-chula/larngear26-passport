/**
 * Wire types for /api/wordle/* (Camper). Field-for-field match with the FE
 * contract in src/types/wordle.ts (IT-214) and docs/api/wordle.md. Change
 * all three together.
 */

/** Wordle runs on camp Days 1-3. */
export type WordleDayNumber = 1 | 2 | 3;
export type WordleDayState = "locked" | "open" | "answered" | "closed";
export type WordleBonusState = "locked" | "unlocked" | "solved";
export type WordleLetterResult = "correct" | "present" | "absent";

export interface WordleEvaluatedGuess {
  guess: string;
  feedback: Array<WordleLetterResult>;
  isCorrect: boolean;
  submittedAt: string;
}

export interface WordleDayStatus {
  day: WordleDayNumber;
  state: WordleDayState;
  pattern: Array<number>;
  totalLength: number;
  hint: string | null;
  opensAt: string;
  closesAt: string;
  awardsGear: boolean;
  submission: WordleEvaluatedGuess | null;
}

export interface WordleBonusStatus {
  state: WordleBonusState;
  pattern: Array<number>;
  totalLength: number;
  hint: string | null;
  guesses: Array<WordleEvaluatedGuess>;
  solvedAt: string | null;
}

export interface WordleStatusResponse {
  serverNow: string;
  currentDay: WordleDayNumber | null;
  days: Array<WordleDayStatus>;
  bonus: WordleBonusStatus;
}

export interface SubmitWordleAnswerResponse {
  day: WordleDayNumber;
  guess: string;
  feedback: Array<WordleLetterResult>;
  isCorrect: boolean;
  submittedAt: string;
  bonusUnlocked: boolean;
}

export interface SubmitWordleBonusGuessResponse {
  guess: string;
  feedback: Array<WordleLetterResult>;
  isCorrect: boolean;
  solved: boolean;
  submittedAt: string;
}

// ---------------------------------------------------------------------------
// /api/admin/wordle/* (Admin, IT-12-BE-03). Contract: docs/api/wordle.md
// "Admin Endpoints". Field-for-field match with the Admin types in
// src/types/wordle.ts (FE #75); change them together.
// ---------------------------------------------------------------------------

export type AdminWordleSlot = "day1" | "day2" | "day3" | "bonus";

export interface AdminWordleWordItem {
  id: string;
  slot: AdminWordleSlot;
  /** 1-3 for a daily word, null for the bonus word. */
  day: WordleDayNumber | null;
  isBonus: boolean;
  /** Display form with a space between words, e.g. "ITIM SKIBIDI". */
  answer: string;
  pattern: Array<number>;
  totalLength: number;
  /** "" when the word has no hint. */
  hint: string;
  opensAt: string | null;
  closesAt: string | null;
  /** Daily: submissions. Bonus: campers with at least one guess. */
  answeredCount: number;
  /** Daily: correct submissions. Bonus: campers who solved it. */
  correctCount: number;
  updatedAt: string;
  /** Admin who last edited the word; null if never edited through the API. */
  updatedBy: string | null;
  /** Campers see the word only once it is published. */
  isPublished: boolean;
}

export interface AdminWordleWordListResponse {
  words: Array<AdminWordleWordItem>;
}

/** Every field is optional: one that is left out (or null) keeps its stored value. */
export interface AdminUpdateWordleWordRequest {
  /** Letters A-Z (any case) and spaces; spaces separate words. */
  answer?: string;
  /** Non-blank text. */
  hint?: string;
  opensAt?: string | null;
  closesAt?: string | null;
  /** Required (true) to change the letters of a word that has answers. */
  confirmAnsweredEdit?: boolean;
  /** true publishes the word to campers, false makes it a draft again. */
  isPublished?: boolean;
}

export type AdminWordleEditableField =
  "answer" | "pattern" | "hint" | "opensAt" | "closesAt" | "isPublished";

export interface AdminUpdateWordleWordResponse {
  word: AdminWordleWordItem;
  /** Empty when the request matched what was stored (nothing written). */
  changedFields: Array<AdminWordleEditableField>;
  /** Stored answers whose correctness changed because of this edit. */
  regradedCount: number;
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

export interface AdminWordleSummaryResponse {
  /** Active campers in a house who answered at least one of Days 1-3. */
  totalCampersAnswered: number;
  totalBonusSolves: number;
  houses: Array<AdminWordleHouseSummaryItem>;
}
