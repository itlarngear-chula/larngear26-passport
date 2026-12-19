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
// "Admin Endpoints".
// ---------------------------------------------------------------------------

export interface AdminWordleWord {
  id: string;
  kind: "daily" | "bonus";
  /** 1-3 for a daily word, null for the bonus word. */
  day: WordleDayNumber | null;
  /** Display form with a space between words, e.g. "ITIM SKIBIDI". */
  answer: string;
  pattern: Array<number>;
  totalLength: number;
  hint: string | null;
  opensAt: string;
  closesAt: string;
  awardsGear: boolean;
  /** Stored answers: submissions for a daily word, all guesses for the bonus. */
  answerCount: number;
  updatedAt: string;
  /** Admin who last edited the word; null if never edited through the API. */
  updatedBy: string | null;
}

export interface AdminWordleWordsResponse {
  words: Array<AdminWordleWord>;
}

export interface UpdateAdminWordleWordRequest {
  /** Letters A-Z (any case) and spaces; spaces separate words. */
  answer: string;
  /** null or blank clears the hint. */
  hint: string | null;
  opensAt: string;
  closesAt: string;
  /** Required (true) to change the letters of a word that has answers. */
  confirmRegrade?: boolean;
}

export type AdminWordleEditableField =
  "answer" | "pattern" | "hint" | "opensAt" | "closesAt";

export interface UpdateAdminWordleWordResponse {
  word: AdminWordleWord;
  /** Empty when the request matched what was stored (nothing written). */
  changedFields: Array<AdminWordleEditableField>;
  /** Stored answers whose correctness changed because of this edit. */
  regradedCount: number;
}

export interface AdminWordleDaySummary {
  day: WordleDayNumber;
  answered: number;
  correct: number;
}

export interface AdminWordleHouseSummary {
  houseId: string;
  name: string;
  color: string | null;
  members: number;
  days: Array<AdminWordleDaySummary>;
  bonusSolves: number;
}

export interface AdminWordleSummaryResponse {
  generatedAt: string;
  houses: Array<AdminWordleHouseSummary>;
}
