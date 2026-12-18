import type {
  WordleEvaluatedGuess,
  WordleLetterResult,
  WordlePattern,
} from "@/types/wordle";

export interface WordleTileSlot {
  /** Global 0-based index across all letters of the puzzle. */
  index: number;
  letter: string;
  state: WordleLetterResult | "filled" | "empty";
}

export interface WordleWordGroup {
  wordIndex: number;
  slots: Array<WordleTileSlot>;
}

export interface WordleTileSizeSpec {
  /** Tailwind classes for tile width, height, and font size. */
  tileClass: string;
  /** Gap between tiles inside a word group. */
  tileGapClass: string;
  /** Gap between word groups on the same line and between wrapped lines. */
  groupGapClass: string;
}

const RESULT_PRIORITY: Record<WordleLetterResult, number> = {
  absent: 1,
  present: 2,
  correct: 3,
};

/**
 * Splits typed letters and optional per-letter feedback into indivisible word groups
 * according to `pattern` (e.g. [3, 3, 2, 2] for "SEE YOU AT CU").
 */
export function buildWordleWordGroups(
  pattern: ReadonlyArray<number>,
  letters: string,
  feedback?: ReadonlyArray<WordleLetterResult> | null,
): Array<WordleWordGroup> {
  const normalized = letters.toUpperCase().replace(/[^A-Z]/g, "");
  const groups: Array<WordleWordGroup> = [];
  let cursor = 0;

  for (let wordIndex = 0; wordIndex < pattern.length; wordIndex += 1) {
    const length = Math.max(0, Math.floor(pattern[wordIndex]));
    const slots: Array<WordleTileSlot> = [];

    for (let offset = 0; offset < length; offset += 1) {
      const index = cursor + offset;
      const letter = normalized[index] ?? "";
      const evaluated = feedback?.[index];
      const state: WordleTileSlot["state"] = evaluated
        ? evaluated
        : letter
          ? "filled"
          : "empty";
      slots.push({ index, letter, state });
    }

    groups.push({ wordIndex, slots });
    cursor += length;
  }

  return groups;
}

/**
 * Picks responsive, readable tile dimensions based on the longest single word group
 * and total word length so tiles match Figma's 65x65px on 5-letter words while fitting
 * 7, 8, 9, 10, 11, and 32-letter multi-word answers on a 402px phone without overflow
 * or shrinking below a readable minimum (30px).
 */
export function resolveWordleTileSize(
  pattern: WordlePattern,
  compact = false,
): WordleTileSizeSpec {
  const longestWord = pattern.reduce((max, len) => Math.max(max, len), 0);
  const totalLetters = pattern.reduce((sum, len) => sum + len, 0);

  if (compact) {
    if (longestWord <= 5 && totalLetters <= 5) {
      return {
        tileClass: "h-[46px] w-[46px] text-[26px]",
        tileGapClass: "gap-1",
        groupGapClass: "gap-x-3 gap-y-1.5",
      };
    }
    if (longestWord <= 8) {
      return {
        tileClass: "h-[36px] w-[34px] text-[18px] sm:h-[40px] sm:w-[38px]",
        tileGapClass: "gap-1",
        groupGapClass: "gap-x-3 gap-y-1.5",
      };
    }
    return {
      tileClass: "h-[34px] w-[30px] text-[15px] sm:h-[38px] sm:w-[34px]",
      tileGapClass: "gap-[3px]",
      groupGapClass: "gap-x-2.5 gap-y-1.5",
    };
  }

  // Exact Figma 5-letter tile geometry: 65x65px, 40px letter, 4px gap
  if (longestWord <= 5 && totalLetters <= 5) {
    return {
      tileClass: "h-[65px] w-[65px] text-[40px]",
      tileGapClass: "gap-1",
      groupGapClass: "gap-x-4 gap-y-2.5",
    };
  }

  // Multi-word answers with short groups (e.g. SEE YOU AT CU -> [3, 3, 2, 2])
  if (longestWord <= 6 && totalLetters <= 12) {
    return {
      tileClass: "h-[48px] w-[44px] text-[26px] sm:h-[52px] sm:w-[48px]",
      tileGapClass: "gap-1",
      groupGapClass: "gap-x-4 gap-y-2.5",
    };
  }

  // 7-8 letter words or 32-letter multi-word bonus ([8, 8, 8, 8], [4, 7])
  if (longestWord <= 8) {
    return {
      tileClass:
        "h-[44px] w-[39px] text-[22px] sm:h-[48px] sm:w-[44px] sm:text-[26px]",
      tileGapClass: "gap-1",
      groupGapClass: "gap-x-4 gap-y-2.5",
    };
  }

  // 9-letter single words (e.g. ADMISSION -> [9])
  if (longestWord <= 9) {
    return {
      tileClass:
        "h-[42px] w-[35px] text-[20px] sm:h-[46px] sm:w-[40px] sm:text-[24px]",
      tileGapClass: "gap-1",
      groupGapClass: "gap-x-3 gap-y-2",
    };
  }

  // 10+ letter single word (never shrunk below readable 30px minimum)
  return {
    tileClass:
      "h-[38px] w-[30px] text-[16px] sm:h-[44px] sm:w-[36px] sm:text-[20px]",
    tileGapClass: "gap-[3px]",
    groupGapClass: "gap-x-3 gap-y-2",
  };
}

/**
 * Computes the best-known result color for every A-Z key across all evaluated guesses.
 * Precedence: correct > present > absent. Keys never downgrade.
 */
export function computeWordleKeyStates(
  guesses: ReadonlyArray<Pick<WordleEvaluatedGuess, "guess" | "feedback">>,
): Record<string, WordleLetterResult> {
  const states: Record<string, WordleLetterResult> = {};

  for (const entry of guesses) {
    const letters = entry.guess.toUpperCase().replace(/[^A-Z]/g, "");
    for (let i = 0; i < letters.length; i += 1) {
      const ch = letters[i];
      const next = entry.feedback[i];
      if (!ch || !next) continue;
      const prev = states[ch];
      if (!prev || RESULT_PRIORITY[next] > RESULT_PRIORITY[prev]) {
        states[ch] = next;
      }
    }
  }

  return states;
}

/** Appends a single A-Z letter if the current input has not reached `maxLength`. */
export function appendWordleLetter(
  current: string,
  rawLetter: string,
  maxLength: number,
): string {
  if (maxLength <= 0) return "";
  const cleanedCurrent = current.toUpperCase().replace(/[^A-Z]/g, "");
  if (cleanedCurrent.length >= maxLength) return cleanedCurrent;
  const match = rawLetter.toUpperCase().match(/^[A-Z]$/);
  if (!match) return cleanedCurrent;
  return `${cleanedCurrent}${match[0]}`;
}

/** Removes the last letter from the current Wordle input. */
export function deleteWordleLetter(current: string): string {
  const cleaned = current.toUpperCase().replace(/[^A-Z]/g, "");
  return cleaned.slice(0, -1);
}

/** Returns true only when the typed input fills every tile in `pattern`. */
export function isWordleInputComplete(
  current: string,
  pattern: ReadonlyArray<number>,
): boolean {
  const targetLength = pattern.reduce((sum, len) => sum + len, 0);
  if (targetLength <= 0) return false;
  const cleaned = current.toUpperCase().replace(/[^A-Z]/g, "");
  return cleaned.length === targetLength;
}
