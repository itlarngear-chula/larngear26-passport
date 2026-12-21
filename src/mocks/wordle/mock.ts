import {
  deriveWordlePattern,
  getPatternTotalLength,
  normalizeWordleLetters,
  WordleApiError,
  type AdminUpdateWordleWordRequest,
  type AdminUpdateWordleWordResponse,
  type AdminWordleSummaryResponse,
  type AdminWordleWordItem,
  type AdminWordleWordListResponse,
  type SubmitWordleAnswerRequest,
  type SubmitWordleAnswerResponse,
  type SubmitWordleBonusGuessRequest,
  type SubmitWordleBonusGuessResponse,
  type WordleDayNumber,
  type WordleStatusResponse,
} from "@/types/wordle";
import {
  evaluateWordleGuess,
  MOCK_ADMIN_WORDLE_SUMMARY,
  MOCK_ADMIN_WORDLE_WORDS,
  MOCK_WORDLE_STATUS_BONUS_SOLVED,
  MOCK_WORDLE_STATUS_BONUS_UNLOCKED,
  MOCK_WORDLE_STATUS_CLOSED,
  MOCK_WORDLE_STATUS_LOCKED,
  MOCK_WORDLE_STATUS_LONG_32,
  MOCK_WORDLE_STATUS_OPEN,
} from "./fixtures";

const MOCK_FLAG_ALLOWLIST = new Set(["1", "true", "yes", "on"]);
const MAX_ADMIN_WORD_LETTERS = 32;

export type MockWordlePreset =
  | "locked"
  | "open"
  | "closed"
  | "bonus_unlocked"
  | "bonus_solved"
  | "long_32"
  | "rate_limited"
  | "error";

export function isWordleMockFlag(
  raw: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  if (nodeEnv === "production") return false;
  if (!raw) return false;
  return MOCK_FLAG_ALLOWLIST.has(raw.trim().toLowerCase());
}

export function isWordleMock(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return isWordleMockFlag(process.env.NEXT_PUBLIC_WORDLE_MOCK);
}

function cloneStatus(source: WordleStatusResponse): WordleStatusResponse {
  return {
    serverNow: source.serverNow,
    currentDay: source.currentDay,
    days: source.days.map((d) => ({
      ...d,
      pattern: [...d.pattern],
      submission: d.submission
        ? { ...d.submission, feedback: [...d.submission.feedback] }
        : null,
    })),
    bonus: {
      ...source.bonus,
      pattern: [...source.bonus.pattern],
      guesses: source.bonus.guesses.map((g) => ({
        ...g,
        feedback: [...g.feedback],
      })),
    },
  };
}

function presetToStatus(preset: MockWordlePreset): WordleStatusResponse {
  switch (preset) {
    case "locked":
      return cloneStatus(MOCK_WORDLE_STATUS_LOCKED);
    case "closed":
      return cloneStatus(MOCK_WORDLE_STATUS_CLOSED);
    case "bonus_unlocked":
      return cloneStatus(MOCK_WORDLE_STATUS_BONUS_UNLOCKED);
    case "bonus_solved":
      return cloneStatus(MOCK_WORDLE_STATUS_BONUS_SOLVED);
    case "long_32":
      return cloneStatus(MOCK_WORDLE_STATUS_LONG_32);
    case "open":
    case "rate_limited":
    case "error":
    default:
      return cloneStatus(MOCK_WORDLE_STATUS_OPEN);
  }
}

interface MockWordleState {
  preset: MockWordlePreset;
  status: WordleStatusResponse;
  words: Array<AdminWordleWordItem>;
  summary: AdminWordleSummaryResponse;
}

function createInitialState(
  preset: MockWordlePreset = "open",
): MockWordleState {
  const words = MOCK_ADMIN_WORDLE_WORDS.map((w) => ({
    ...w,
    pattern: [...w.pattern],
  }));
  if (preset === "long_32") {
    words[0] = {
      ...words[0],
      answer: "GEARS",
      pattern: [5],
      totalLength: 5,
      hint: "คำทดสอบความยาว 5 ตัวอักษร",
    };
    words[4] = {
      ...words[4],
      answer: "LARNGEAR PASSPORT ENGINEER CAMPFOUR",
      pattern: [8, 8, 8, 8],
      totalLength: 32,
      hint: "คำโบนัสทดสอบความยาวสูงสุด 32 ตัวอักษร (4 คำ)",
    };
  }
  return {
    preset,
    status: presetToStatus(preset),
    words,
    summary: {
      ...MOCK_ADMIN_WORDLE_SUMMARY,
      houses: MOCK_ADMIN_WORDLE_SUMMARY.houses.map((h) => ({
        ...h,
        days: h.days.map((d) => ({ ...d })),
      })),
    },
  };
}

let state: MockWordleState = createInitialState("open");

export function setMockWordlePreset(preset: MockWordlePreset): void {
  state = createInitialState(preset);
}

export function resetMockWordleState(): void {
  state = createInitialState("open");
}

function findAnswerForDay(day: WordleDayNumber): string {
  const found = state.words.find((w) => w.day === day);
  return found?.answer ?? "ADMISSION";
}

function findBonusAnswer(): string {
  const found = state.words.find((w) => w.isBonus);
  return found?.answer ?? "ITIM SKIBIDI";
}

export const mockWordleApi = {
  async getWordleStatus(): Promise<WordleStatusResponse> {
    if (state.preset === "error") {
      throw new WordleApiError("INTERNAL_ERROR", 500, "Mock API error");
    }
    return cloneStatus(state.status);
  },

  async submitWordleAnswer(
    input: SubmitWordleAnswerRequest,
  ): Promise<SubmitWordleAnswerResponse> {
    if (state.preset === "error") {
      throw new WordleApiError("INTERNAL_ERROR", 500, "Mock API error");
    }
    if (state.preset === "rate_limited") {
      throw new WordleApiError(
        "RATE_LIMITED",
        429,
        "Too many requests",
        undefined,
        5,
      );
    }

    const dayEntry = state.status.days.find((d) => d.day === input.day);
    if (!dayEntry) {
      throw new WordleApiError("NOT_FOUND", 404, "Wordle day not found");
    }
    if (dayEntry.state === "locked") {
      throw new WordleApiError("NOT_OPEN_YET", 409, "Daily word not open yet");
    }
    if (dayEntry.state === "closed") {
      throw new WordleApiError("CLOSED", 409, "Daily word is closed");
    }
    if (dayEntry.state === "answered" || dayEntry.submission) {
      throw new WordleApiError(
        "ALREADY_ANSWERED",
        409,
        "Daily word already answered",
      );
    }

    const normalized = normalizeWordleLetters(input.answer);
    if (normalized.length !== dayEntry.totalLength) {
      throw new WordleApiError("INVALID_LENGTH", 400, "Invalid answer length", {
        answer: `Answer must be exactly ${dayEntry.totalLength} A-Z letters.`,
      });
    }

    const answer = findAnswerForDay(input.day);
    const feedback = evaluateWordleGuess(normalized, answer);
    const isCorrect =
      feedback.length > 0 && feedback.every((tile) => tile === "correct");
    const submittedAt = new Date().toISOString();

    dayEntry.state = "answered";
    dayEntry.submission = {
      guess: normalized,
      feedback,
      isCorrect,
      submittedAt,
    };

    const bonusUnlocked = input.day === 4 && isCorrect;
    if (bonusUnlocked && state.status.bonus.state === "locked") {
      const bonusWord = state.words.find((w) => w.isBonus);
      state.status.bonus = {
        ...state.status.bonus,
        state: "unlocked",
        hint: bonusWord?.hint ?? state.status.bonus.hint,
      };
    }

    return {
      day: input.day,
      guess: normalized,
      feedback: [...feedback],
      isCorrect,
      submittedAt,
      bonusUnlocked,
    };
  },

  async submitWordleBonusGuess(
    input: SubmitWordleBonusGuessRequest,
  ): Promise<SubmitWordleBonusGuessResponse> {
    if (state.preset === "error") {
      throw new WordleApiError("INTERNAL_ERROR", 500, "Mock API error");
    }
    if (state.preset === "rate_limited") {
      throw new WordleApiError(
        "RATE_LIMITED",
        429,
        "Bonus guess rate limited",
        undefined,
        5,
      );
    }

    if (state.status.bonus.state === "locked") {
      throw new WordleApiError(
        "BONUS_LOCKED",
        403,
        "Answer Day 4 correctly to unlock bonus",
      );
    }

    const normalized = normalizeWordleLetters(input.guess);
    if (normalized.length !== state.status.bonus.totalLength) {
      throw new WordleApiError("INVALID_LENGTH", 400, "Invalid guess length", {
        guess: `Guess must be exactly ${state.status.bonus.totalLength} A-Z letters.`,
      });
    }

    const answer = findBonusAnswer();
    const feedback = evaluateWordleGuess(normalized, answer);
    const isCorrect =
      feedback.length > 0 && feedback.every((tile) => tile === "correct");
    const submittedAt = new Date().toISOString();

    state.status.bonus.guesses.push({
      guess: normalized,
      feedback,
      isCorrect,
      submittedAt,
    });

    if (isCorrect && state.status.bonus.state !== "solved") {
      state.status.bonus.state = "solved";
      state.status.bonus.solvedAt = submittedAt;
    }

    return {
      guess: normalized,
      feedback: [...feedback],
      isCorrect,
      solved: state.status.bonus.state === "solved",
      submittedAt,
    };
  },

  async adminListWordleWords(): Promise<AdminWordleWordListResponse> {
    if (state.preset === "error") {
      throw new WordleApiError("INTERNAL_ERROR", 500, "Mock API error");
    }
    return {
      words: state.words.map((w) => ({ ...w, pattern: [...w.pattern] })),
    };
  },

  async adminUpdateWordleWord(
    wordId: string,
    patch: AdminUpdateWordleWordRequest,
  ): Promise<AdminUpdateWordleWordResponse> {
    if (state.preset === "error") {
      throw new WordleApiError("INTERNAL_ERROR", 500, "Mock API error");
    }
    const idx = state.words.findIndex((w) => w.id === wordId);
    if (idx === -1) {
      throw new WordleApiError("NOT_FOUND", 404, "Word not found");
    }

    const current = state.words[idx];
    if (
      patch.answer !== undefined &&
      current.answeredCount > 0 &&
      !patch.confirmAnsweredEdit
    ) {
      throw new WordleApiError(
        "WORD_ALREADY_ANSWERED",
        409,
        "Word already has camper answers; confirmAnsweredEdit is required.",
      );
    }

    let nextAnswer = current.answer;
    let nextPattern = [...current.pattern];
    let nextTotalLength = current.totalLength;

    if (patch.answer !== undefined) {
      const cleaned = patch.answer.trim().replace(/\s+/g, " ").toUpperCase();
      if (!/^[A-Z ]+$/.test(cleaned)) {
        throw new WordleApiError("VALIDATION_ERROR", 400, "Invalid answer", {
          answer: "Answer must contain only A-Z letters and spaces.",
        });
      }
      const derived = deriveWordlePattern(cleaned);
      const total = getPatternTotalLength(derived);
      if (total < 1 || total > MAX_ADMIN_WORD_LETTERS) {
        throw new WordleApiError("VALIDATION_ERROR", 400, "Invalid length", {
          answer: `Answer must be 1..${MAX_ADMIN_WORD_LETTERS} letters.`,
        });
      }
      nextAnswer = cleaned;
      nextPattern = derived;
      nextTotalLength = total;
    }

    const nextHint =
      patch.hint !== undefined ? patch.hint.trim() : current.hint;
    if (!nextHint) {
      throw new WordleApiError("VALIDATION_ERROR", 400, "Invalid hint", {
        hint: "Hint must not be blank.",
      });
    }

    const nextOpensAt =
      patch.opensAt !== undefined ? patch.opensAt : current.opensAt;
    const nextClosesAt =
      patch.closesAt !== undefined ? patch.closesAt : current.closesAt;

    if (nextOpensAt && nextClosesAt) {
      const opensMs = Date.parse(nextOpensAt);
      const closesMs = Date.parse(nextClosesAt);
      if (
        Number.isNaN(opensMs) ||
        Number.isNaN(closesMs) ||
        opensMs >= closesMs
      ) {
        throw new WordleApiError(
          "VALIDATION_ERROR",
          400,
          "Invalid schedule window",
          { closesAt: "closesAt must be later than opensAt." },
        );
      }
    }

    const updated: AdminWordleWordItem = {
      ...current,
      answer: nextAnswer,
      pattern: nextPattern,
      totalLength: nextTotalLength,
      hint: nextHint,
      opensAt: nextOpensAt,
      closesAt: nextClosesAt,
      updatedAt: new Date().toISOString(),
      updatedBy: "admin-mock",
      isPublished: patch.isPublished ?? current.isPublished,
    };

    state.words[idx] = updated;

    // Keep camper status pattern/hint synchronized in mock mode
    if (updated.day !== null) {
      const dayEntry = state.status.days.find((d) => d.day === updated.day);
      if (dayEntry) {
        dayEntry.pattern = [...updated.pattern];
        dayEntry.totalLength = updated.totalLength;
        if (dayEntry.state !== "locked") {
          dayEntry.hint = updated.hint;
        }
        if (updated.opensAt) dayEntry.opensAt = updated.opensAt;
        if (updated.closesAt) dayEntry.closesAt = updated.closesAt;
      }
    } else if (updated.isBonus) {
      state.status.bonus.pattern = [...updated.pattern];
      state.status.bonus.totalLength = updated.totalLength;
      if (state.status.bonus.state !== "locked") {
        state.status.bonus.hint = updated.hint;
      }
    }

    return { word: { ...updated, pattern: [...updated.pattern] } };
  },

  async adminGetWordleSummary(): Promise<AdminWordleSummaryResponse> {
    if (state.preset === "error") {
      throw new WordleApiError("INTERNAL_ERROR", 500, "Mock API error");
    }
    return {
      ...state.summary,
      houses: state.summary.houses.map((h) => ({
        ...h,
        days: h.days.map((d) => ({ ...d })),
      })),
    };
  },
};
