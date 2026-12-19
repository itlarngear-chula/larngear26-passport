import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "@/lib/api/request";
import { wasteSortingApi } from "@/lib/api/waste-sorting";
import {
  createWasteSortingMock,
  type MockScenario,
} from "@/mocks/waste-sorting/mock";

const PATH = "/api/games/waste-sorting/attempts";

function mockFetch(status: number, body: unknown) {
  return mock.method(globalThis, "fetch", async () =>
    Response.json(body, { status }),
  );
}

function createMock(scenario: MockScenario) {
  return createWasteSortingMock({ scenario, latencyMs: 0 });
}

function hasCode(code: string) {
  return (error: unknown) => error instanceof ApiError && error.code === code;
}

/** Runs the timers so a mock call with no latency can finish. */
async function settle<T>(call: Promise<T>): Promise<T> {
  // Rejections are checked by the caller.
  call.catch(() => {});
  mock.timers.tick(0);
  return call;
}

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

// ---- real client ----

test("getPlays GETs the attempts", async () => {
  const body = { attemptsUsed: 1, remainingAttempts: 2 };
  const fetchMock = mockFetch(200, body);
  assert.deepEqual(await wasteSortingApi.getPlays(), body);
  assert.equal(fetchMock.mock.calls[0].arguments[0], PATH);
});

test("startAttempt POSTs the start request id", async () => {
  const fetchMock = mockFetch(200, {});
  await wasteSortingApi.startAttempt({ startRequestId: "id-1" });
  const [url, init] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, PATH);
  assert.equal(init?.method, "POST");
  assert.equal(init?.body, JSON.stringify({ startRequestId: "id-1" }));
});

test("submitResult POSTs the attempt and its score", async () => {
  const body = { attemptId: "attempt-1", finalScore: 150 };
  const fetchMock = mockFetch(200, {});
  await wasteSortingApi.submitResult(body);
  const [url, init] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, "/api/games/waste-sorting/results");
  assert.equal(init?.method, "POST");
  assert.equal(init?.body, JSON.stringify(body));
});

test("every call gives up when the server does not answer", async () => {
  const timeout = new AbortController();
  mock.method(AbortSignal, "timeout", () => timeout.signal);
  mock.method(
    globalThis,
    "fetch",
    (_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener("abort", reject),
      ),
  );
  const plays = wasteSortingApi.getPlays();
  const start = wasteSortingApi.startAttempt({ startRequestId: "id-1" });
  const submit = wasteSortingApi.submitResult({
    attemptId: "attempt-1",
    finalScore: 150,
  });
  timeout.abort();
  await assert.rejects(plays, hasCode("NETWORK_ERROR"));
  await assert.rejects(start, hasCode("NETWORK_ERROR"));
  await assert.rejects(submit, hasCode("NETWORK_ERROR"));
});

test("startAttempt keeps the codes the game reacts to", async () => {
  for (const code of ["ATTEMPT_LIMIT_REACHED", "WASTE_SORTING_CLOSED"]) {
    mockFetch(409, { error: { code } });
    await assert.rejects(
      wasteSortingApi.startAttempt({ startRequestId: "id-1" }),
      hasCode(code),
    );
    mock.restoreAll();
  }
});

// ---- mock ----

test("mock: three plays a day, and a new day starts at Bangkok midnight", async () => {
  // 23:50 in Bangkok.
  mock.timers.enable({
    apis: ["Date", "setTimeout"],
    now: new Date("2026-12-22T16:50:00.000Z"),
  });
  const api = createMock("normal");

  for (const number of [1, 2, 3]) {
    const attempt = await settle(
      api.startAttempt({ startRequestId: `id-${number}` }),
    );
    assert.equal(attempt.attemptNumber, number);
    assert.equal(attempt.remainingAttempts, 3 - number);
    assert.equal(attempt.remainingMs, 30_000);
    mock.timers.tick(30_000);
  }
  await assert.rejects(
    settle(api.startAttempt({ startRequestId: "id-4" })),
    hasCode("ATTEMPT_LIMIT_REACHED"),
  );

  mock.timers.tick(10 * 60 * 1000);
  assert.deepEqual(await settle(api.getPlays()), {
    attemptsUsed: 0,
    remainingAttempts: 3,
    closed: false,
  });
});

test("mock: the same id, or a new id during a round, uses one play", async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 });
  const api = createMock("normal");
  const first = await settle(api.startAttempt({ startRequestId: "id-1" }));
  mock.timers.tick(10_000);
  for (const startRequestId of ["id-1", "id-2"]) {
    const again = await settle(api.startAttempt({ startRequestId }));
    assert.equal(again.attemptId, first.attemptId);
    assert.equal(again.remainingMs, 20_000);
    assert.equal(again.remainingAttempts, 2);
  }
  mock.timers.tick(60_000);
  const late = await settle(api.startAttempt({ startRequestId: "id-1" }));
  assert.equal(late.remainingMs, 0);
});

test("mock: used plays survive a reload", async () => {
  const saved = new Map<string, string>();
  const getStorage = () => ({
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  });
  const options = { scenario: "normal", latencyMs: 0, getStorage } as const;
  await createWasteSortingMock(options).startAttempt({ startRequestId: "a" });
  const { remainingAttempts } =
    await createWasteSortingMock(options).getPlays();
  assert.equal(remainingAttempts, 2);

  // Another scenario does not count those plays.
  const lastPlay = createWasteSortingMock({
    ...options,
    scenario: "last-play",
  });
  assert.equal((await lastPlay.getPlays()).remainingAttempts, 1);
});

test("mock: the other scenarios", async () => {
  const start = { startRequestId: "id-1" };

  const lastPlay = await createMock("last-play").startAttempt(start);
  assert.equal(lastPlay.attemptNumber, 3);
  assert.equal(lastPlay.remainingAttempts, 0);

  const unlimited = createMock("unlimited");
  await unlimited.startAttempt(start);
  assert.equal((await unlimited.getPlays()).remainingAttempts, 3);

  assert.equal((await createMock("no-plays").getPlays()).remainingAttempts, 0);
  assert.equal((await createMock("closed").getPlays()).closed, true);
  assert.equal((await createMock("start-error").getPlays()).attemptsUsed, 0);

  const refusals = {
    "no-plays": "ATTEMPT_LIMIT_REACHED",
    closed: "WASTE_SORTING_CLOSED",
    "start-error": "INTERNAL_ERROR",
    error: "INTERNAL_ERROR",
  } as const;
  for (const [scenario, code] of Object.entries(refusals))
    await assert.rejects(
      createMock(scenario as MockScenario).startAttempt(start),
      hasCode(code),
    );
  await assert.rejects(
    createMock("error").getPlays(),
    hasCode("INTERNAL_ERROR"),
  );
});

test("mock: saves one score for each round that is over", async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 });
  const api = createMock("normal");
  const { attemptId } = await settle(
    api.startAttempt({ startRequestId: "id-1" }),
  );
  const submit = (finalScore: number, id = attemptId) =>
    settle(api.submitResult({ attemptId: id, finalScore }));

  await assert.rejects(submit(150), hasCode("ATTEMPT_IN_PROGRESS"));
  mock.timers.tick(30_000);
  await assert.rejects(submit(120), hasCode("VALIDATION_ERROR"));
  await assert.rejects(submit(150, "other"), hasCode("ATTEMPT_NOT_FOUND"));

  const saved = await submit(150);
  assert.equal(saved.finalScore, 150);
  // Sending it again gives the same result, not a second one.
  assert.deepEqual(await submit(150), saved);
  await assert.rejects(submit(200), hasCode("RESULT_CONFLICT"));
});

test("mock: submit-error saves the score on the fourth try", async () => {
  mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 });
  const api = createMock("submit-error");
  const { attemptId } = await settle(
    api.startAttempt({ startRequestId: "id-1" }),
  );
  mock.timers.tick(30_000);
  const body = { attemptId, finalScore: 150 };
  for (let i = 0; i < 3; i++)
    await assert.rejects(
      settle(api.submitResult(body)),
      hasCode("INTERNAL_ERROR"),
    );
  assert.equal((await settle(api.submitResult(body))).finalScore, 150);
});
