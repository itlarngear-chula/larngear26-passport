import assert from "node:assert/strict";
import test from "node:test";
import { shouldRetryWordleQuery } from "@/hooks/useWordle";
import {
  getWordleStatus,
  resolveWordleApiUrl,
  submitWordleAnswer,
} from "@/lib/api/wordle";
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
} from "@/mocks/wordle/fixtures";
import {
  isWordleMockFlag,
  mockWordleApi,
  resetMockWordleState,
  setMockWordlePreset,
} from "@/mocks/wordle/mock";
import {
  deriveWordlePattern,
  getPatternTotalLength,
  getWordleErrorMessage,
  normalizeWordleLetters,
  WordleApiError,
} from "@/types/wordle";

test("isWordleMockFlag enforces production guard and allowlist, and resolveWordleApiUrl trims slashes", () => {
  assert.equal(isWordleMockFlag("true", "development"), true);
  assert.equal(isWordleMockFlag("1", "development"), true);
  assert.equal(isWordleMockFlag("YES", "test"), true);
  assert.equal(isWordleMockFlag("on", "development"), true);
  assert.equal(isWordleMockFlag("false", "development"), false);
  assert.equal(isWordleMockFlag(undefined, "development"), false);
  assert.equal(isWordleMockFlag("true", "production"), false);
  assert.equal(isWordleMockFlag("1", "production"), false);

  const prevApiUrl = process.env.NEXT_PUBLIC_API_URL;
  try {
    process.env.NEXT_PUBLIC_API_URL = "https://api.example.com///";
    assert.equal(
      resolveWordleApiUrl("/api/wordle/status"),
      "https://api.example.com/api/wordle/status",
    );
    delete process.env.NEXT_PUBLIC_API_URL;
    assert.equal(
      resolveWordleApiUrl("/api/wordle/status"),
      "/api/wordle/status",
    );
  } finally {
    if (prevApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = prevApiUrl;
    }
  }
});

test("word pattern helpers and Wordle two-pass evaluator handle multi-word and duplicate letters", () => {
  assert.deepEqual(deriveWordlePattern("SEE YOU AT CU"), [3, 3, 2, 2]);
  assert.deepEqual(deriveWordlePattern("ITIM SKIBIDI"), [4, 7]);
  assert.equal(getPatternTotalLength([3, 3, 2, 2]), 10);
  assert.equal(normalizeWordleLetters(" see you at cu! "), "SEEYOUATCU");

  // Duplicate letter edge case: answer has one 'S' at index 0; guess has 'S' at 0 and 1
  assert.deepEqual(evaluateWordleGuess("SSXXX", "SAAAA"), [
    "correct",
    "absent",
    "absent",
    "absent",
    "absent",
  ]);
  // Exact match
  assert.deepEqual(evaluateWordleGuess("NIAOKAI", "NIAOKAI"), [
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
  ]);
});

test("mock fixtures cover all camper states, 32-letter bonus, and 8 houses without PII", () => {
  assert.equal(
    MOCK_WORDLE_STATUS_LOCKED.days.every(
      (d) => d.state === "locked" && d.hint === null,
    ),
    true,
  );
  assert.equal(MOCK_WORDLE_STATUS_OPEN.days[0].submission?.isCorrect, true);
  assert.equal(MOCK_WORDLE_STATUS_OPEN.days[1].submission?.isCorrect, false);
  assert.equal(MOCK_WORDLE_STATUS_OPEN.days[2].state, "open");
  assert.equal(MOCK_WORDLE_STATUS_CLOSED.days[0].state, "closed");
  assert.equal(MOCK_WORDLE_STATUS_BONUS_UNLOCKED.bonus.state, "unlocked");
  assert.equal(MOCK_WORDLE_STATUS_BONUS_SOLVED.bonus.state, "solved");
  assert.equal(MOCK_WORDLE_STATUS_LONG_32.days[0].totalLength, 5);
  assert.equal(MOCK_WORDLE_STATUS_LONG_32.bonus.totalLength, 32);
  assert.equal(MOCK_ADMIN_WORDLE_WORDS.length, 5);
  assert.equal(MOCK_ADMIN_WORDLE_SUMMARY.houses.length, 8);
});

test("mockWordleApi supports camper daily submit, bonus solve, rate limit, and Admin edit guard", async () => {
  resetMockWordleState();

  // Day 3 is open -> valid answer succeeds and locks second submit
  const day3Res = await mockWordleApi.submitWordleAnswer({
    day: 3,
    answer: "niaokai",
  });
  assert.equal(day3Res.isCorrect, true);
  assert.equal(day3Res.guess, "NIAOKAI");

  await assert.rejects(
    () => mockWordleApi.submitWordleAnswer({ day: 3, answer: "NIAOKAI" }),
    (err: unknown) =>
      err instanceof WordleApiError && err.code === "ALREADY_ANSWERED",
  );

  // Bonus is locked before Day 4 is solved
  await assert.rejects(
    () => mockWordleApi.submitWordleBonusGuess({ guess: "ITIMSKIBIDI" }),
    (err: unknown) =>
      err instanceof WordleApiError && err.code === "BONUS_LOCKED",
  );

  // Bonus unlocked preset allows unlimited guesses until solved
  setMockWordlePreset("bonus_unlocked");
  const wrongBonus = await mockWordleApi.submitWordleBonusGuess({
    guess: "AAAAAAAAAAA",
  });
  assert.equal(wrongBonus.isCorrect, false);
  assert.equal(wrongBonus.solved, false);

  const solvedBonus = await mockWordleApi.submitWordleBonusGuess({
    guess: "ITIM SKIBIDI",
  });
  assert.equal(solvedBonus.isCorrect, true);
  assert.equal(solvedBonus.solved, true);

  // Rate limited preset returns 429 RATE_LIMITED with retryAfter
  setMockWordlePreset("rate_limited");
  await assert.rejects(
    () => mockWordleApi.submitWordleBonusGuess({ guess: "ITIMSKIBIDI" }),
    (err: unknown) =>
      err instanceof WordleApiError &&
      err.code === "RATE_LIMITED" &&
      err.retryAfter === 5,
  );

  // Admin edit on already-answered word requires confirmAnsweredEdit
  resetMockWordleState();
  await assert.rejects(
    () =>
      mockWordleApi.adminUpdateWordleWord("wordle-word-day1", {
        answer: "LARN GEAR",
      }),
    (err: unknown) =>
      err instanceof WordleApiError && err.code === "WORD_ALREADY_ANSWERED",
  );

  const updated = await mockWordleApi.adminUpdateWordleWord(
    "wordle-word-day1",
    {
      answer: "LARN GEAR",
      confirmAnsweredEdit: true,
    },
  );
  assert.equal(updated.word.answer, "LARN GEAR");
  assert.deepEqual(updated.word.pattern, [4, 4]);
  assert.equal(updated.word.totalLength, 8);

  // Admin mock rejects blank hints and inverted opensAt/closesAt windows
  await assert.rejects(
    () =>
      mockWordleApi.adminUpdateWordleWord("wordle-word-day3", {
        hint: "   ",
      }),
    (err: unknown) =>
      err instanceof WordleApiError && err.code === "VALIDATION_ERROR",
  );
  await assert.rejects(
    () =>
      mockWordleApi.adminUpdateWordleWord("wordle-word-day3", {
        opensAt: "2026-12-21T23:59:00+07:00",
        closesAt: "2026-12-21T18:00:00+07:00",
      }),
    (err: unknown) =>
      err instanceof WordleApiError && err.code === "VALIDATION_ERROR",
  );
});

test("real HTTP Wordle client handles unknown states, domain error codes, non-JSON 2xx, and retries", async () => {
  const originalFetch = globalThis.fetch;
  const prevMock = process.env.NEXT_PUBLIC_WORDLE_MOCK;
  delete process.env.NEXT_PUBLIC_WORDLE_MOCK;

  try {
    // Unknown day/bonus states from a newer backend degrade safely to "unknown"
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          serverNow: "2026-12-20T18:00:00+07:00",
          currentDay: 1,
          days: [
            {
              day: 1,
              state: "future_state",
              pattern: [5],
              totalLength: 5,
              hint: null,
              opensAt: "2026-12-19T18:00:00+07:00",
              closesAt: "2026-12-19T23:59:00+07:00",
              awardsGear: true,
              submission: null,
            },
          ],
          bonus: {
            state: "mystery_state",
            pattern: [4, 7],
            totalLength: 11,
            hint: null,
            guesses: [],
            solvedAt: null,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )) as typeof fetch;

    const status = await getWordleStatus();
    assert.equal(status.days[0].state, "unknown");
    assert.equal(status.bonus.state, "unknown");

    // 429 RATE_LIMITED preserves Retry-After
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { code: "RATE_LIMITED" } }), {
        status: 429,
        headers: {
          "content-type": "application/json",
          "retry-after": "5",
        },
      })) as typeof fetch;

    await assert.rejects(
      () => submitWordleAnswer({ day: 1, answer: "ADMISSION" }),
      (err: unknown) =>
        err instanceof WordleApiError &&
        err.code === "RATE_LIMITED" &&
        err.retryAfter === 5,
    );

    // 429 RATE_LIMITED preserves retryAfter from JSON body when header is absent
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ error: { code: "RATE_LIMITED", retryAfter: 7 } }),
        {
          status: 429,
          headers: { "content-type": "application/json" },
        },
      )) as typeof fetch;

    await assert.rejects(
      () => submitWordleAnswer({ day: 1, answer: "ADMISSION" }),
      (err: unknown) =>
        err instanceof WordleApiError &&
        err.code === "RATE_LIMITED" &&
        err.retryAfter === 7,
    );

    // Malformed 200 status payload (null) throws typed WordleApiError instead of TypeError
    globalThis.fetch = (async () =>
      new Response("null", {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () => getWordleStatus(),
      (err: unknown) =>
        err instanceof WordleApiError &&
        err.code === "UNKNOWN_ERROR" &&
        err.status === 200,
    );

    // Non-JSON 200 throws typed WordleApiError instead of returning null
    globalThis.fetch = (async () =>
      new Response("<html>proxy</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as typeof fetch;

    await assert.rejects(
      () => getWordleStatus(),
      (err: unknown) =>
        err instanceof WordleApiError &&
        err.code === "UNKNOWN_ERROR" &&
        err.status === 200,
    );

    // Retry policy skips 4xx and retries 5xx once
    assert.equal(
      shouldRetryWordleQuery(0, new WordleApiError("ALREADY_ANSWERED", 409)),
      false,
    );
    assert.equal(
      shouldRetryWordleQuery(0, new WordleApiError("INTERNAL_ERROR", 500)),
      true,
    );
    assert.equal(
      shouldRetryWordleQuery(1, new WordleApiError("INTERNAL_ERROR", 500)),
      false,
    );
    assert.ok(
      getWordleErrorMessage(new WordleApiError("BONUS_LOCKED", 403)).length > 0,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (prevMock === undefined) {
      delete process.env.NEXT_PUBLIC_WORDLE_MOCK;
    } else {
      process.env.NEXT_PUBLIC_WORDLE_MOCK = prevMock;
    }
  }
});
