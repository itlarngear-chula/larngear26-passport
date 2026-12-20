import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addScore,
  gameReducer,
  getCompletedRound,
  getInitialState,
  INITIAL_GAME_STATE,
  type GameAction,
  type GameState,
} from "@/components/waste-sorting/game-state";
import type { SortOutcome } from "@/config/waste-sorting";
import type { StartAttemptResponse } from "@/types/waste-sorting";

const NOW = 5_000;

function attempt(
  overrides: Partial<StartAttemptResponse> = {},
): StartAttemptResponse {
  return {
    attemptId: "attempt-1",
    attemptNumber: 1,
    remainingAttempts: 2,
    startedAt: "2026-12-22T05:00:00.000Z",
    endsAt: "2026-12-22T05:00:30.000Z",
    remainingMs: 30_000,
    ...overrides,
  };
}

function run(state: GameState, ...actions: Array<GameAction>): GameState {
  return actions.reduce(gameReducer, state);
}

const COUNT_TO_ZERO: Array<GameAction> = [
  { type: "count-down" },
  { type: "count-down" },
  { type: "count-down" },
];

function playing(overrides: Partial<StartAttemptResponse> = {}): GameState {
  return run(INITIAL_GAME_STATE, { type: "start" }, ...COUNT_TO_ZERO, {
    type: "begin-round",
    attempt: attempt(overrides),
    now: NOW,
  });
}

function score(itemId: number, outcome: SortOutcome, now = NOW): GameAction {
  return { type: "score", itemId, outcome, now };
}

const END: GameAction = { type: "tick", now: NOW + 30_000 };

// ---- scoring ----

test("a correct item adds 100", () => {
  assert.equal(run(playing(), score(1, "correct")).score, 100);
});

test("a wrong bin and a missed item each take 50", () => {
  const state = run(playing(), score(1, "correct"), score(2, "wrong"));
  assert.equal(state.score, 50);
  assert.equal(run(state, score(3, "missed")).score, 0);
});

test("the score never goes below 0, also in the middle of a round", () => {
  assert.equal(addScore(0, "wrong"), 0);
  const state = run(playing(), score(1, "missed"), score(2, "correct"));
  assert.equal(state.score, 100);
});

test("one item changes the score once", () => {
  const state = run(playing(), score(1, "correct"));
  assert.equal(run(state, score(1, "correct")), state);
  assert.equal(run(state, score(1, "missed")), state);
});

test("nothing scores outside a running round", () => {
  for (const state of [
    INITIAL_GAME_STATE,
    run(INITIAL_GAME_STATE, { type: "start" }),
    run(playing(), END),
  ])
    assert.equal(run(state, score(1, "correct")), state);
});

test("nothing scores after the time is up, even before the next tick", () => {
  const state = playing();
  assert.equal(run(state, score(1, "correct", NOW + 30_000)), state);
  assert.equal(run(state, score(1, "correct", NOW + 29_999)).score, 100);
});

// ---- timer ----

test("the timer counts down whole seconds and ends the round at 0", () => {
  const state = playing();
  assert.equal(state.secondsLeft, 30);
  assert.equal(run(state, { type: "tick", now: NOW + 500 }), state);
  assert.equal(run(state, { type: "tick", now: NOW + 1_000 }).secondsLeft, 29);

  const almostOver = run(state, { type: "tick", now: NOW + 29_999 });
  assert.equal(almostOver.secondsLeft, 1);
  assert.equal(almostOver.phase, "playing");

  const over = run(almostOver, END);
  assert.equal(over.secondsLeft, 0);
  assert.equal(over.phase, "round-result");
});

test("a late tick, e.g. after switching apps, ends the round", () => {
  const state = run(playing(), { type: "tick", now: NOW + 90_000 });
  assert.equal(state.phase, "round-result");
  assert.equal(state.secondsLeft, 0);
});

test("a round joined late only lasts the time the server has left", () => {
  const state = playing({ remainingMs: 12_300 });
  assert.equal(state.secondsLeft, 13);
  assert.equal(
    run(state, { type: "tick", now: NOW + 12_300 }).phase,
    "round-result",
  );
});

// ---- phases ----

test("the countdown shows 3, 2, 1 and then waits for the server", () => {
  let state = run(INITIAL_GAME_STATE, { type: "start" });
  assert.equal(state.count, 3);
  for (const count of [2, 1, 0, 0]) {
    state = run(state, { type: "count-down" });
    assert.equal(state.count, count);
    assert.equal(state.phase, "countdown");
  }
});

test("a round cannot begin before the countdown is over", () => {
  const state = run(INITIAL_GAME_STATE, { type: "start" });
  const begin: GameAction = {
    type: "begin-round",
    attempt: attempt(),
    now: NOW,
  };
  assert.equal(run(state, begin), state);
  assert.equal(run(INITIAL_GAME_STATE, begin), INITIAL_GAME_STATE);
});

test("starting again during a countdown or a round does nothing", () => {
  const countdown = run(
    INITIAL_GAME_STATE,
    { type: "start" },
    { type: "count-down" },
  );
  assert.equal(run(countdown, { type: "start" }), countdown);

  const round = run(playing(), score(1, "correct"));
  assert.equal(run(round, { type: "start" }), round);
  assert.equal(
    run(round, { type: "begin-round", attempt: attempt(), now: NOW + 100 }),
    round,
  );
});

test("the last play of the day ends in completed", () => {
  const state = run(playing({ remainingAttempts: 0, attemptNumber: 3 }), END);
  assert.equal(state.phase, "completed");
  assert.equal(run(state, END), state);
});

test("instructions open and close only from the start screen", () => {
  const open = run(INITIAL_GAME_STATE, { type: "open-instructions" });
  assert.equal(open.phase, "instructions");
  assert.equal(run(open, { type: "close-instructions" }).phase, "idle");

  const round = playing();
  assert.equal(run(round, { type: "open-instructions" }), round);
  assert.equal(run(round, { type: "close-instructions" }), round);
});

test("a failed start goes back to idle, and the next start clears it", () => {
  const failed = run(INITIAL_GAME_STATE, { type: "start" }, ...COUNT_TO_ZERO, {
    type: "fail-start",
  });
  assert.equal(failed.phase, "idle");
  assert.equal(failed.hasStartFailed, true);
  assert.equal(run(failed, { type: "start" }).hasStartFailed, false);
});

// ---- final score and reset ----

test("only a round that ran to its end has a result", () => {
  const round = run(playing(), score(1, "correct"), score(2, "correct"));
  assert.equal(getCompletedRound(INITIAL_GAME_STATE), null);
  assert.equal(getCompletedRound(round), null);
  assert.deepEqual(getCompletedRound(run(round, END)), {
    attemptId: "attempt-1",
    attemptNumber: 1,
    finalScore: 200,
  });
});

test("the next round starts without anything from the last one", () => {
  const result = run(playing(), score(1, "correct"), END);
  assert.deepEqual(run(result, { type: "start" }), {
    ...INITIAL_GAME_STATE,
    phase: "countdown",
  });

  const next = run(result, { type: "start" }, ...COUNT_TO_ZERO, {
    type: "begin-round",
    attempt: attempt({ attemptId: "attempt-2", attemptNumber: 2 }),
    now: NOW,
  });
  assert.equal(next.score, 0);
  // Item ids start over in every round.
  assert.equal(run(next, score(1, "correct")).score, 100);
});

test("a page opened with an unsaved score shows that result first", () => {
  assert.equal(getInitialState(null), INITIAL_GAME_STATE);

  const state = getInitialState({ attemptId: "attempt-9", finalScore: 750 });
  assert.equal(state.phase, "round-result");
  assert.deepEqual(getCompletedRound(state), {
    attemptId: "attempt-9",
    attemptNumber: null,
    finalScore: 750,
  });
  // The next play starts clean.
  const next = run(state, { type: "start" });
  assert.equal(next.phase, "countdown");
  assert.equal(next.score, 0);
  assert.equal(next.attempt, null);
});
