import { PLAYS_PER_DAY, ROUND_SECONDS } from "@/config/waste-sorting";
import { ApiError } from "@/lib/api/request";
import { isMockAuth } from "@/lib/auth/mock";
import type {
  PlaysResponse,
  StartAttemptRequest,
  StartAttemptResponse,
  SubmitResultRequest,
  SubmitResultResponse,
} from "@/types/waste-sorting";

export const MOCK_SCENARIOS = [
  /** Three plays a day, kept in localStorage like the server keeps them. */
  "normal",
  /** Never runs out of plays. For trying out the game. */
  "unlimited",
  /** One play left. */
  "last-play",
  /** No plays left today. */
  "no-plays",
  /** The game is over for good (after Day 3). */
  "closed",
  /** The number of plays loads, but starting a round fails with a 500. */
  "start-error",
  /** Saving a score fails with a 500 three times, then works. */
  "submit-error",
  /** Every call fails with a 500. */
  "error",
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

function isMockScenario(value: unknown): value is MockScenario {
  return (MOCK_SCENARIOS as ReadonlyArray<unknown>).includes(value);
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

type MockOptions = {
  scenario: MockScenario;
  latencyMs?: number;
  /** Keeps the used plays across reloads. Omit for in-memory only. */
  getStorage?: () => Storage;
};

type SavedAttempt = {
  attemptId: string;
  startRequestIds: Array<string>;
  startedAtMs: number;
  result?: SubmitResultResponse;
};

const STORAGE_PREFIX = "lg26:mock-waste-sorting:";
const ROUND_MS = ROUND_SECONDS * 1000;

/** Plays used before the page opened. */
const USED_BEFORE: Partial<Record<MockScenario, number>> = {
  "last-play": PLAYS_PER_DAY - 1,
  "no-plays": PLAYS_PER_DAY,
};

/** Asia/Bangkok has no daylight saving time, so a fixed offset is enough. */
function toBangkokDay(ms: number): number {
  const HOUR_MS = 60 * 60 * 1000;
  return Math.floor((ms + 7 * HOUR_MS) / (24 * HOUR_MS));
}

/** In-browser stand-in for /api/games/waste-sorting, with the same rules. */
export function createWasteSortingMock({
  scenario,
  latencyMs = 300,
  getStorage,
}: MockOptions) {
  let savedInMemory: Array<SavedAttempt> = [];
  // Each scenario has its own plays, so switching does not mix them up.
  const storageKey = STORAGE_PREFIX + scenario;
  const failedSubmits = new Map<string, number>();

  function load(): Array<SavedAttempt> {
    if (!getStorage) return savedInMemory;
    const raw = getStorage().getItem(storageKey);
    return raw === null ? [] : (JSON.parse(raw) as Array<SavedAttempt>);
  }

  function save(attempts: Array<SavedAttempt>) {
    if (getStorage) getStorage().setItem(storageKey, JSON.stringify(attempts));
    else savedInMemory = attempts;
  }

  function getTodaysAttempts(attempts: Array<SavedAttempt>) {
    const today = toBangkokDay(Date.now());
    return attempts.filter((a) => toBangkokDay(a.startedAtMs) === today);
  }

  function countPlays(attempts: Array<SavedAttempt>): PlaysResponse {
    if (scenario === "unlimited")
      return { attemptsUsed: 0, remainingAttempts: PLAYS_PER_DAY };
    const attemptsUsed = Math.min(
      PLAYS_PER_DAY,
      (USED_BEFORE[scenario] ?? 0) + getTodaysAttempts(attempts).length,
    );
    return { attemptsUsed, remainingAttempts: PLAYS_PER_DAY - attemptsUsed };
  }

  function toResponse(
    attempt: SavedAttempt,
    attempts: Array<SavedAttempt>,
  ): StartAttemptResponse {
    const endsAtMs = attempt.startedAtMs + ROUND_MS;
    const index = getTodaysAttempts(attempts).indexOf(attempt);
    return {
      attemptId: attempt.attemptId,
      attemptNumber:
        index === -1 ? null : (USED_BEFORE[scenario] ?? 0) + index + 1,
      remainingAttempts: countPlays(attempts).remainingAttempts,
      startedAt: new Date(attempt.startedAtMs).toISOString(),
      endsAt: new Date(endsAtMs).toISOString(),
      remainingMs: Math.max(0, endsAtMs - Date.now()),
    };
  }

  async function respond() {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    if (scenario === "error") throw new ApiError("INTERNAL_ERROR", 500);
  }

  return {
    async getPlays(): Promise<PlaysResponse> {
      await respond();
      return { ...countPlays(load()), closed: scenario === "closed" };
    },

    async startAttempt({
      startRequestId,
    }: StartAttemptRequest): Promise<StartAttemptResponse> {
      await respond();
      if (scenario === "start-error") throw new ApiError("INTERNAL_ERROR", 500);

      const attempts = load();
      const sameRequest = attempts.find((a) =>
        a.startRequestIds.includes(startRequestId),
      );
      if (sameRequest) return toResponse(sameRequest, attempts);

      // Like the server: a new request joins a round that is still running.
      const running = attempts.find(
        (a) => a.startedAtMs + ROUND_MS > Date.now(),
      );
      if (running) {
        running.startRequestIds.push(startRequestId);
        save(attempts);
        return toResponse(running, attempts);
      }

      if (scenario === "closed")
        throw new ApiError("WASTE_SORTING_CLOSED", 409);
      if (countPlays(attempts).remainingAttempts === 0)
        throw new ApiError("ATTEMPT_LIMIT_REACHED", 409);

      const attempt: SavedAttempt = {
        attemptId: crypto.randomUUID(),
        startRequestIds: [startRequestId],
        startedAtMs: Date.now(),
      };
      attempts.push(attempt);
      save(attempts);
      return toResponse(attempt, attempts);
    },

    async submitResult({
      attemptId,
      finalScore,
    }: SubmitResultRequest): Promise<SubmitResultResponse> {
      await respond();
      const failed = failedSubmits.get(attemptId) ?? 0;
      if (scenario === "submit-error" && failed < 3) {
        failedSubmits.set(attemptId, failed + 1);
        throw new ApiError("INTERNAL_ERROR", 500);
      }

      const attempts = load();
      const attempt = attempts.find((a) => a.attemptId === attemptId);
      if (!attempt) throw new ApiError("ATTEMPT_NOT_FOUND", 404);
      if (attempt.startedAtMs + ROUND_MS > Date.now())
        throw new ApiError("ATTEMPT_IN_PROGRESS", 409);
      if (attempt.result) {
        if (attempt.result.finalScore !== finalScore)
          throw new ApiError("RESULT_CONFLICT", 409);
        return attempt.result;
      }
      if (finalScore % 50 !== 0 || finalScore < 0 || finalScore > 5000)
        throw new ApiError("VALIDATION_ERROR", 400);

      attempt.result = {
        resultId: crypto.randomUUID(),
        attemptId,
        finalScore,
        submittedAt: new Date().toISOString(),
      };
      save(attempts);
      return attempt.result;
    },
  };
}

/**
 * Set NEXT_PUBLIC_WASTE_SORTING_MOCK to one of MOCK_SCENARIOS. When unset, it
 * follows NEXT_PUBLIC_AUTH_MOCK: auth mock on means "normal". Never on in
 * production builds.
 */
const MOCK_FLAG = process.env.NEXT_PUBLIC_WASTE_SORTING_MOCK;

function getActiveScenario(): MockScenario | null {
  if (process.env.NODE_ENV === "production") return null;
  if (isMockScenario(MOCK_FLAG)) return MOCK_FLAG;
  return isMockAuth ? "normal" : null;
}

const activeScenario = getActiveScenario();

export const wasteSortingMock =
  activeScenario === null
    ? null
    : createWasteSortingMock({
        scenario: activeScenario,
        getStorage: () => localStorage,
      });
