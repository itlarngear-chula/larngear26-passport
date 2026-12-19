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
