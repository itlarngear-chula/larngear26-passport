/** Rules of the Waste Sorting game. Change the numbers here only. */

/** Points for one item. "missed": it fell past the bins without being sorted. */
export const OUTCOME_SCORES = {
  correct: 100,
  wrong: -50,
  missed: -50,
} as const;

export type SortOutcome = keyof typeof OUTCOME_SCORES;

/** The numbers shown before a round starts: 3, 2, 1. */
export const COUNTDOWN_FROM = 3;

/** Length of a round. The server uses the same number. */
export const ROUND_SECONDS = 30;

/** Rounds a camper can play in one day (Asia/Bangkok). Set by the server. */
export const PLAYS_PER_DAY = 3;
