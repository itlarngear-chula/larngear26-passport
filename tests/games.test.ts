import assert from "node:assert/strict";
import test from "node:test";
import {
  getWasteSortingAvailability,
  getWordleAvailability,
} from "@/lib/api/games";
import {
  getGamesMockPreset,
  getMockGameAvailability,
} from "@/mocks/games/game-status";

const ENV_KEYS = ["NEXT_PUBLIC_GAMES_MOCK"] as const;
const originalEnv = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function setMock(preset: string | undefined, nodeEnv = "test") {
  if (nodeEnv === "production") {
    assert.equal(getGamesMockPreset(nodeEnv), null);
  }
  if (preset === undefined) delete process.env.NEXT_PUBLIC_GAMES_MOCK;
  else process.env.NEXT_PUBLIC_GAMES_MOCK = preset;
}

test("games mock preset uses an allowlist and is disabled in production", () => {
  try {
    setMock(" BOTH-OPEN ");
    assert.equal(getGamesMockPreset(), "both-open");
    setMock("unknown");
    assert.equal(getGamesMockPreset(), null);
    process.env.NEXT_PUBLIC_GAMES_MOCK = "status-error";
    assert.equal(getGamesMockPreset("production"), null);
  } finally {
    restoreEnv();
  }
});

test("mock availability returns configured game states", () => {
  try {
    setMock("waste-closed");
    assert.equal(getMockGameAvailability("wasteSorting"), "closed");
    assert.equal(getMockGameAvailability("wordle"), "open");
  } finally {
    restoreEnv();
  }
});

test("waste sorting availability maps the optional closed API field and uses apiRequest", async () => {
  const previousFetch = globalThis.fetch;
  try {
    setMock(undefined);
    let requestedUrl = "";
    let credentials: RequestCredentials | undefined;
    globalThis.fetch = (async (input, init) => {
      requestedUrl = String(input);
      credentials = init?.credentials;
      return Response.json({
        attemptsUsed: 0,
        remainingAttempts: 2,
        closed: true,
      });
    }) as typeof fetch;
    assert.equal(await getWasteSortingAvailability(), "closed");
    assert.equal(requestedUrl, "/api/games/waste-sorting/attempts");
    assert.equal(credentials, "include");
    globalThis.fetch = (async () =>
      Response.json({ attemptsUsed: 0, remainingAttempts: 2 })) as typeof fetch;
    assert.equal(await getWasteSortingAvailability(), "open");
  } finally {
    globalThis.fetch = previousFetch;
    restoreEnv();
  }
});

test("Wordle closes only when every daily puzzle is closed and bonus is locked", async () => {
  const previousFetch = globalThis.fetch;
  try {
    setMock(undefined);
    const status = (states: Array<string>, bonus: string) => ({
      serverNow: "2026-12-20T18:00:00+07:00",
      currentDay: null,
      days: states.map((state, index) => ({
        day: index + 1,
        state,
        pattern: [],
        totalLength: 0,
        hint: null,
        opensAt: "2026-12-20T18:00:00+07:00",
        closesAt: "2026-12-20T23:59:00+07:00",
        awardsGear: false,
        submission: null,
      })),
      bonus: {
        state: bonus,
        pattern: [],
        totalLength: 0,
        hint: null,
        guesses: [],
        solvedAt: null,
      },
    });
    globalThis.fetch = (async () =>
      Response.json(
        status(["closed", "closed", "closed", "open"], "locked"),
      )) as typeof fetch;
    assert.equal(await getWordleAvailability(), "open");
    globalThis.fetch = (async () =>
      Response.json(
        status(["closed", "closed", "closed", "closed"], "unlocked"),
      )) as typeof fetch;
    assert.equal(await getWordleAvailability(), "open");
    globalThis.fetch = (async () =>
      Response.json(
        status(["closed", "closed", "closed", "closed"], "locked"),
      )) as typeof fetch;
    assert.equal(await getWordleAvailability(), "closed");
  } finally {
    globalThis.fetch = previousFetch;
    restoreEnv();
  }
});
