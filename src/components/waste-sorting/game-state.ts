import {
  COUNTDOWN_FROM,
  OUTCOME_SCORES,
  ROUND_SECONDS,
  type SortOutcome,
} from "@/config/waste-sorting";
import type {
  StartAttemptResponse,
  SubmitResultRequest,
} from "@/types/waste-sorting";

/**
 * idle <-> instructions
 * idle -> countdown -> playing -> round-result | completed -> countdown ...
 * A failed start goes from countdown back to idle.
 * A page that opens with an unsaved score starts on round-result.
 *
 * "completed" is the result of the last play of the day.
 */
export type GamePhase =
  | "idle"
  | "instructions"
  | "countdown"
  | "playing"
  | "round-result"
  | "completed";

export type GameState = {
  phase: GamePhase;
  /** 3, 2, 1, then 0 while waiting for the server to start the round. */
  count: number;
  /** The attempt being played, or the last one on a result screen. */
  attempt: Pick<
    StartAttemptResponse,
    "attemptId" | "attemptNumber" | "remainingAttempts"
  > | null;
  /** When the round ends, on the performance.now() clock. */
  endsAt: number;
  secondsLeft: number;
  score: number;
  /** Items that already changed the score in this round. */
  scoredItemIds: ReadonlyArray<number>;
  /** The last start failed. Cleared by the next one. */
  hasStartFailed: boolean;
};

export type GameAction =
  | { type: "open-instructions" }
  | { type: "close-instructions" }
  | { type: "start" }
  | { type: "count-down" }
  | { type: "begin-round"; attempt: StartAttemptResponse; now: number }
  | { type: "fail-start" }
  | { type: "score"; itemId: number; outcome: SortOutcome; now: number }
  | { type: "tick"; now: number };

export const INITIAL_GAME_STATE: GameState = {
  phase: "idle",
  count: COUNTDOWN_FROM,
  attempt: null,
  endsAt: 0,
  secondsLeft: ROUND_SECONDS,
  score: 0,
  scoredItemIds: [],
  hasStartFailed: false,
};

/** Opens on the result of an earlier round that is not saved yet, if any. */
export function getInitialState(
  unsavedResult: SubmitResultRequest | null,
): GameState {
  if (unsavedResult === null) return INITIAL_GAME_STATE;
  return {
    ...INITIAL_GAME_STATE,
    phase: "round-result",
    // Only the id is kept. The plays left on the screen come from the server.
    attempt: {
      attemptId: unsavedResult.attemptId,
      attemptNumber: null,
      remainingAttempts: 0,
    },
    secondsLeft: 0,
    score: unsavedResult.finalScore,
  };
}

/** A round's score never goes below 0. */
export function addScore(score: number, outcome: SortOutcome): number {
  return Math.max(0, score + OUTCOME_SCORES[outcome]);
}

/**
 * Every rule about what may happen when. An action that does not fit the
 * current phase returns the same state, so a double tap or a late timer does
 * nothing.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "open-instructions":
      if (state.phase !== "idle") return state;
      return { ...state, phase: "instructions" };

    case "close-instructions":
      if (state.phase !== "instructions") return state;
      return { ...state, phase: "idle" };

    case "start":
      if (
        state.phase !== "idle" &&
        state.phase !== "round-result" &&
        state.phase !== "completed"
      )
        return state;
      // Nothing from the previous round is kept.
      return { ...INITIAL_GAME_STATE, phase: "countdown" };

    case "count-down":
      if (state.phase !== "countdown" || state.count === 0) return state;
      return { ...state, count: state.count - 1 };

    case "begin-round": {
      if (state.phase !== "countdown" || state.count !== 0) return state;
      const { attempt, now } = action;
      return {
        ...state,
        phase: "playing",
        attempt,
        endsAt: now + attempt.remainingMs,
        secondsLeft: toSeconds(attempt.remainingMs),
      };
    }

    case "fail-start":
      if (state.phase !== "countdown") return state;
      return { ...INITIAL_GAME_STATE, hasStartFailed: true };

    case "score": {
      const { itemId, outcome, now } = action;
      if (state.phase !== "playing" || now >= state.endsAt) return state;
      if (state.scoredItemIds.includes(itemId)) return state;
      return {
        ...state,
        score: addScore(state.score, outcome),
        scoredItemIds: [...state.scoredItemIds, itemId],
      };
    }

    case "tick": {
      if (state.phase !== "playing") return state;
      const msLeft = state.endsAt - action.now;
      if (msLeft <= 0) {
        const hasPlaysLeft = (state.attempt?.remainingAttempts ?? 0) > 0;
        return {
          ...state,
          phase: hasPlaysLeft ? "round-result" : "completed",
          secondsLeft: 0,
        };
      }
      const secondsLeft = toSeconds(msLeft);
      return secondsLeft === state.secondsLeft
        ? state
        : { ...state, secondsLeft };
    }
  }
}

/** Rounded up, so the display reaches 0 only when the round is over. */
function toSeconds(ms: number): number {
  return Math.ceil(ms / 1000);
}

export type CompletedRound = {
  attemptId: string;
  /** Null for a round that started before midnight or before a reload. */
  attemptNumber: number | null;
  finalScore: number;
};

/** The result to save, or null while there is no round that ran to its end. */
export function getCompletedRound(state: GameState): CompletedRound | null {
  const isOver = state.phase === "round-result" || state.phase === "completed";
  if (!isOver || state.attempt === null) return null;
  return {
    attemptId: state.attempt.attemptId,
    attemptNumber: state.attempt.attemptNumber,
    finalScore: state.score,
  };
}
