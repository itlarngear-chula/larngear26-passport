import type {
  SubmitWordleAnswerResponse,
  SubmitWordleBonusGuessResponse,
  WordleBonusStatus,
  WordleDayNumber,
  WordleDayStatus,
  WordleEvaluatedGuess,
  WordleStatusResponse,
} from "./types";
import { evaluateGuess, normalizeGuess, patternLength } from "./feedback";
import type { WordleRepository, WordleWordRow } from "./repository";

/** Bonus guesses: 1 per 5 seconds per camper. */
export const WORDLE_BONUS_RATE_LIMIT = {
  maxAttempts: 1,
  windowSeconds: 5,
} as const;

/** The daily word whose correct answer unlocks the bonus. */
export const BONUS_UNLOCK_DAY = 3;

/** Wordle runs on camp Days 1-3. A Day 4 row, if one exists, is ignored. */
export const LAST_WORDLE_DAY = 3;

/**
 * Days 1-3 award Gear (10,000 x correct / members each). The bonus awards none.
 * Gear is credited by the IT-204 job from public.wordle_gear_stats (IT-212).
 */
export const GEAR_DAYS: ReadonlySet<number> = new Set([1, 2, 3]);

export type WordleErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_LENGTH"
  | "NOT_OPEN_YET"
  | "CLOSED"
  | "ALREADY_ANSWERED"
  | "BONUS_LOCKED"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "WORD_ALREADY_ANSWERED";

export const WORDLE_ERROR_STATUS: Record<WordleErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_LENGTH: 400,
  NOT_OPEN_YET: 409,
  CLOSED: 409,
  ALREADY_ANSWERED: 409,
  BONUS_LOCKED: 403,
  RATE_LIMITED: 429,
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  WORD_ALREADY_ANSWERED: 409,
};

export interface WordleFailure {
  ok: false;
  code: WordleErrorCode;
  details?: Record<string, string>;
  retryAfter?: number;
}

export type WordleResult<T> = { ok: true; body: T } | WordleFailure;

function failure(
  code: WordleErrorCode,
  details?: Record<string, string>,
  retryAfter?: number,
): WordleFailure {
  return { ok: false, code, details, retryAfter };
}

export interface CamperContext {
  camperId: string;
  houseId: string | null;
}

// ---------------------------------------------------------------------------
// Input parsing
// ---------------------------------------------------------------------------

function isObject(body: unknown): body is Record<string, unknown> {
  return typeof body === "object" && body !== null && !Array.isArray(body);
}

export function parseAnswerInput(
  body: unknown,
): { ok: true; value: { day: WordleDayNumber; raw: string } } | WordleFailure {
  if (!isObject(body)) {
    return failure("VALIDATION_ERROR", {
      _body: "Request body must be a JSON object.",
    });
  }
  const details: Record<string, string> = {};
  const { day, answer } = body;
  if (
    typeof day !== "number" ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > LAST_WORDLE_DAY
  ) {
    details.day = `day must be an integer from 1 to ${LAST_WORDLE_DAY}.`;
  }
  if (typeof answer !== "string") {
    details.answer = "answer must be a string.";
  }
  if (Object.keys(details).length > 0) {
    return failure("VALIDATION_ERROR", details);
  }
  return {
    ok: true,
    value: { day: day as WordleDayNumber, raw: answer as string },
  };
}

export function parseBonusInput(
  body: unknown,
): { ok: true; value: { raw: string } } | WordleFailure {
  if (!isObject(body)) {
    return failure("VALIDATION_ERROR", {
      _body: "Request body must be a JSON object.",
    });
  }
  if (typeof body.guess !== "string") {
    return failure("VALIDATION_ERROR", { guess: "guess must be a string." });
  }
  return { ok: true, value: { raw: body.guess } };
}

/** Normalizes the guess and checks it against the word's pattern. */
function checkGuess(
  raw: string,
  word: WordleWordRow,
  field: "answer" | "guess",
): { ok: true; guess: string } | WordleFailure {
  const guess = normalizeGuess(raw);
  if (guess === null) {
    return failure("VALIDATION_ERROR", {
      [field]: `${field} may contain only letters A-Z and spaces.`,
    });
  }
  const expected = patternLength(word.pattern);
  if (guess.length !== expected) {
    return failure("INVALID_LENGTH", {
      expectedLength: String(expected),
      receivedLength: String(guess.length),
    });
  }
  return { ok: true, guess };
}

/** Open/close is decided on the server clock only. */
function checkWindow(word: WordleWordRow, now: Date): WordleFailure | null {
  const t = now.getTime();
  if (t < Date.parse(word.opens_at)) {
    return failure("NOT_OPEN_YET", {
      opensAt: new Date(word.opens_at).toISOString(),
    });
  }
  if (t >= Date.parse(word.closes_at)) {
    return failure("CLOSED", {
      closedAt: new Date(word.closes_at).toISOString(),
    });
  }
  return null;
}

// ---------------------------------------------------------------------------
// GET /api/wordle/status
// ---------------------------------------------------------------------------

function iso(value: string): string {
  return new Date(value).toISOString();
}

export async function getWordleStatus(
  repo: WordleRepository,
  camper: CamperContext,
  now: Date,
): Promise<WordleStatusResponse> {
  const [words, submissions, bonusGuesses, bonusSolvedAt] = await Promise.all([
    repo.listWords(),
    repo.listSubmissions(camper.camperId),
    repo.listBonusGuesses(camper.camperId),
    repo.findBonusSolvedAt(camper.camperId),
  ]);
  const t = now.getTime();
  const submissionByWord = new Map(submissions.map((s) => [s.word_id, s]));

  const dailyWords = words
    .filter(
      (w) =>
        w.kind === "daily" &&
        w.day !== null &&
        w.day >= 1 &&
        w.day <= LAST_WORDLE_DAY,
    )
    .sort((a, b) => (a.day ?? 0) - (b.day ?? 0));

  const days: Array<WordleDayStatus> = dailyWords.map((word) => {
    const opensAt = Date.parse(word.opens_at);
    const closesAt = Date.parse(word.closes_at);
    const row = submissionByWord.get(word.id);
    const state: WordleDayStatus["state"] = row
      ? "answered"
      : t < opensAt
        ? "locked"
        : t >= closesAt
          ? "closed"
          : "open";

    // The answer itself is never sent; feedback is derived only from the
    // camper's own submitted guess.
    const submission: WordleEvaluatedGuess | null = row
      ? {
          guess: row.guess,
          feedback:
            row.guess.length === word.answer.length
              ? evaluateGuess(row.guess, word.answer)
              : [],
          isCorrect: row.is_correct,
          submittedAt: iso(row.submitted_at),
        }
      : null;

    return {
      day: word.day as WordleDayNumber,
      state,
      pattern: [...word.pattern],
      totalLength: patternLength(word.pattern),
      hint: state === "locked" ? null : word.hint,
      opensAt: iso(word.opens_at),
      closesAt: iso(word.closes_at),
      awardsGear: GEAR_DAYS.has(word.day as number),
      submission,
    };
  });

  const currentDay =
    days.find((d) => t >= Date.parse(d.opensAt) && t < Date.parse(d.closesAt))
      ?.day ?? null;

  const unlockWord = dailyWords.find((w) => w.day === BONUS_UNLOCK_DAY);
  const unlocked =
    !!unlockWord && submissionByWord.get(unlockWord.id)?.is_correct === true;
  const bonusWord = words.find((w) => w.kind === "bonus");

  const bonus: WordleBonusStatus = {
    state: bonusSolvedAt ? "solved" : unlocked ? "unlocked" : "locked",
    pattern: bonusWord ? [...bonusWord.pattern] : [],
    totalLength: bonusWord ? patternLength(bonusWord.pattern) : 0,
    hint: unlocked && bonusWord ? bonusWord.hint : null,
    guesses:
      unlocked && bonusWord
        ? bonusGuesses.map((g) => ({
            guess: g.guess,
            feedback:
              g.guess.length === bonusWord.answer.length
                ? evaluateGuess(g.guess, bonusWord.answer)
                : [],
            isCorrect: g.is_correct,
            submittedAt: iso(g.created_at),
          }))
        : [],
    solvedAt: bonusSolvedAt ? iso(bonusSolvedAt) : null,
  };

  return {
    serverNow: now.toISOString(),
    currentDay,
    days,
    bonus,
  };
}

// ---------------------------------------------------------------------------
// POST /api/wordle/answer
// ---------------------------------------------------------------------------

async function isBonusUnlocked(
  repo: WordleRepository,
  camperId: string,
): Promise<boolean> {
  const word = await repo.findDailyWord(BONUS_UNLOCK_DAY);
  if (!word) return false;
  const row = await repo.findSubmission(camperId, word.id);
  return row?.is_correct === true;
}

export async function submitWordleAnswer(
  repo: WordleRepository,
  camper: CamperContext,
  input: { day: WordleDayNumber; raw: string },
  now: Date,
): Promise<WordleResult<SubmitWordleAnswerResponse>> {
  const word = await repo.findDailyWord(input.day);
  if (!word) return failure("NOT_FOUND", { day: "No word for this day." });

  // The time window is checked first so a closed word is always CLOSED.
  const closed = checkWindow(word, now);
  if (closed) return closed;

  const houseId = camper.houseId;
  if (!houseId) {
    return failure("FORBIDDEN", { _body: "Camper has no house assigned." });
  }

  const checked = checkGuess(input.raw, word, "answer");
  if (!checked.ok) return checked;

  const isCorrect = checked.guess === word.answer;
  const inserted = await repo.insertSubmission({
    camperId: camper.camperId,
    houseId,
    wordId: word.id,
    guess: checked.guess,
    isCorrect,
  });
  // The unique key, not a prior read, is what stops concurrent double submits.
  if (inserted.status === "duplicate") return failure("ALREADY_ANSWERED");

  const bonusUnlocked =
    input.day === BONUS_UNLOCK_DAY
      ? isCorrect
      : await isBonusUnlocked(repo, camper.camperId);

  return {
    ok: true,
    body: {
      day: input.day,
      guess: checked.guess,
      feedback: evaluateGuess(checked.guess, word.answer),
      isCorrect,
      submittedAt: iso(inserted.submittedAt),
      bonusUnlocked,
    },
  };
}

// ---------------------------------------------------------------------------
// POST /api/wordle/bonus
// ---------------------------------------------------------------------------

export async function submitWordleBonusGuess(
  repo: WordleRepository,
  camper: CamperContext,
  input: { raw: string },
  now: Date,
): Promise<WordleResult<SubmitWordleBonusGuessResponse>> {
  const word = await repo.findBonusWord();
  if (!word) return failure("NOT_FOUND", { _body: "No bonus word." });

  // The time window is checked first so that after the bonus closes (end of
  // Day 3) every camper gets CLOSED, locked or not.
  const closed = checkWindow(word, now);
  if (closed) return closed;

  const houseId = camper.houseId;
  if (!houseId) {
    return failure("FORBIDDEN", { _body: "Camper has no house assigned." });
  }

  if (!(await isBonusUnlocked(repo, camper.camperId))) {
    return failure("BONUS_LOCKED");
  }

  const checked = checkGuess(input.raw, word, "guess");
  if (!checked.ok) return checked;

  // Only well-formed guesses count against the limit, so a typo in length
  // does not make the camper wait.
  const retryAfter = await repo.consumeRateLimit(
    `wordle:bonus:${camper.camperId}`,
    WORDLE_BONUS_RATE_LIMIT.maxAttempts,
    WORDLE_BONUS_RATE_LIMIT.windowSeconds,
  );
  if (retryAfter > 0) {
    return failure("RATE_LIMITED", undefined, retryAfter);
  }

  const isCorrect = checked.guess === word.answer;
  const saved = await repo.insertBonusGuess({
    camperId: camper.camperId,
    houseId,
    guess: checked.guess,
    isCorrect,
  });

  let solved = isCorrect;
  if (isCorrect) {
    await repo.recordBonusSolve({
      camperId: camper.camperId,
      houseId,
      guessId: saved.id,
    });
  } else {
    solved = (await repo.findBonusSolvedAt(camper.camperId)) !== null;
  }

  return {
    ok: true,
    body: {
      guess: checked.guess,
      feedback: evaluateGuess(checked.guess, word.answer),
      isCorrect,
      solved,
      submittedAt: iso(saved.createdAt),
    },
  };
}
