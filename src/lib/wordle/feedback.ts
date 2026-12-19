import type { WordleLetterResult } from "./types";

/** Longest raw `answer`/`guess` string accepted before normalization. */
export const MAX_RAW_GUESS_LENGTH = 128;

/**
 * Normalizes a camper's typed answer to stored form: uppercase A-Z with the
 * spaces between words removed ("see you at cu" -> "SEEYOUATCU").
 * Returns null when it contains anything other than ASCII letters and
 * whitespace, or nothing at all.
 */
export function normalizeGuess(raw: string): string | null {
  if (raw.length > MAX_RAW_GUESS_LENGTH) return null;
  if (!/^[A-Za-z\s]*$/.test(raw)) return null;
  const letters = raw.replace(/\s+/g, "").toUpperCase();
  return letters.length > 0 ? letters : null;
}

export function patternLength(pattern: ReadonlyArray<number>): number {
  return pattern.reduce((sum, n) => sum + n, 0);
}

/**
 * Per-letter Wordle feedback. Exact matches are marked first; remaining
 * letters are `present` only while unmatched copies of that letter remain in
 * the answer, so a repeated letter is never over-reported.
 * Both strings must be normalized and the same length.
 */
export function evaluateGuess(
  guess: string,
  answer: string,
): Array<WordleLetterResult> {
  if (guess.length !== answer.length) {
    throw new Error("Guess and answer lengths differ");
  }
  const result: Array<WordleLetterResult> = Array(guess.length).fill("absent");
  const remaining = new Map<string, number>();

  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) {
      result[i] = "correct";
    } else {
      remaining.set(answer[i], (remaining.get(answer[i]) ?? 0) + 1);
    }
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === "correct") continue;
    const left = remaining.get(guess[i]) ?? 0;
    if (left > 0) {
      result[i] = "present";
      remaining.set(guess[i], left - 1);
    }
  }
  return result;
}
