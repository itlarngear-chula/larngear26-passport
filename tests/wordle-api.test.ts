import assert from "node:assert/strict";
import test from "node:test";
import { evaluateGuess, normalizeGuess } from "@/lib/wordle/feedback";
import { wordleErrorResponse } from "@/lib/wordle/http";
import type {
  WordleBonusGuessRow,
  WordleRepository,
  WordleSubmissionRow,
  WordleWordRow,
} from "@/lib/wordle/repository";
import {
  getWordleStatus,
  parseAnswerInput,
  parseBonusInput,
  submitWordleAnswer,
  submitWordleBonusGuess,
} from "@/lib/wordle/service";

// Wordle runs on camp Days 1-3 in Bangkok (+07:00); each day opens 18:00 and
// closes 23:59. The bonus closes with Day 3.
const day = (d: number) => `2026-12-${String(21 + d).padStart(2, "0")}`;
const at = (d: number, hhmm: string) => new Date(`${day(d)}T${hhmm}:00+07:00`);

const WORDS: Array<WordleWordRow> = [
  ["ADMISSION", [9]],
  ["SIXSEVEN", [8]],
  ["NIAOKAI", [7]],
].map(([answer, pattern], i) => ({
  id: `word-${i + 1}`,
  kind: "daily",
  day: i + 1,
  answer: answer as string,
  pattern: pattern as Array<number>,
  hint: `hint ${i + 1}`,
  opens_at: `${day(i + 1)}T18:00:00+07:00`,
  closes_at: `${day(i + 1)}T23:59:00+07:00`,
}));
// A leftover Day 4 row (the schema still allows one) must be ignored.
WORDS.push({
  id: "word-4",
  kind: "daily",
  day: 4,
  answer: "SEEYOUATCU",
  pattern: [3, 3, 2, 2],
  hint: "hint 4",
  opens_at: `${day(4)}T18:00:00+07:00`,
  closes_at: `${day(4)}T23:59:00+07:00`,
});
WORDS.push({
  id: "word-bonus",
  kind: "bonus",
  day: null,
  answer: "ITIMSKIBIDI",
  pattern: [4, 7],
  hint: "bonus hint",
  opens_at: `${day(1)}T18:00:00+07:00`,
  closes_at: `${day(3)}T23:59:00+07:00`,
});

const CAMPER = { camperId: "camper-1", houseId: "house-1" };

function createRepo(options?: { enforceRateLimit?: boolean }) {
  const submissions = new Map<string, WordleSubmissionRow>();
  const guesses: Array<WordleBonusGuessRow & { camper_id: string }> = [];
  const solves = new Map<string, string>();
  const rate = new Map<string, number>();
  let clock = 0;
  const stamp = () =>
    new Date(Date.UTC(2026, 11, 22, 12, 0, clock++)).toISOString();

  const repo: WordleRepository = {
    async listWords() {
      return WORDS;
    },
    async findDailyWord(d) {
      return WORDS.find((w) => w.kind === "daily" && w.day === d) ?? null;
    },
    async findBonusWord() {
      return WORDS.find((w) => w.kind === "bonus") ?? null;
    },
    async listSubmissions(camperId) {
      return [...submissions.entries()]
        .filter(([k]) => k.startsWith(`${camperId}:`))
        .map(([, v]) => v);
    },
    async findSubmission(camperId, wordId) {
      return submissions.get(`${camperId}:${wordId}`) ?? null;
    },
    async insertSubmission({ camperId, wordId, guess, isCorrect }) {
      // Yield first so concurrent calls interleave like real requests.
      await new Promise((r) => setImmediate(r));
      const key = `${camperId}:${wordId}`;
      if (submissions.has(key)) return { status: "duplicate" };
      const submittedAt = stamp();
      submissions.set(key, {
        word_id: wordId,
        guess,
        is_correct: isCorrect,
        submitted_at: submittedAt,
      });
      return { status: "inserted", submittedAt };
    },
    async listBonusGuesses(camperId) {
      return guesses.filter((g) => g.camper_id === camperId);
    },
    async findBonusSolvedAt(camperId) {
      return solves.get(camperId) ?? null;
    },
    async insertBonusGuess({ camperId, guess, isCorrect }) {
      const row = {
        id: `guess-${guesses.length + 1}`,
        camper_id: camperId,
        guess,
        is_correct: isCorrect,
        created_at: stamp(),
      };
      guesses.push(row);
      return { id: row.id, createdAt: row.created_at };
    },
    async recordBonusSolve({ camperId }) {
      if (solves.has(camperId)) return { status: "duplicate" };
      const solvedAt = stamp();
      solves.set(camperId, solvedAt);
      return { status: "inserted", solvedAt };
    },
    async consumeRateLimit(bucket, maxAttempts, windowSeconds) {
      if (!options?.enforceRateLimit) return 0;
      const next = (rate.get(bucket) ?? 0) + 1;
      rate.set(bucket, next);
      return next > maxAttempts ? windowSeconds : 0;
    },
  };
  return { repo, submissions, guesses, solves };
}

async function solveDay3(repo: WordleRepository) {
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 3, raw: "niaokai" },
    at(3, "20:00"),
  );
  assert.equal(r.ok, true);
}

/** Fails if any answer the camper has not solved appears in the value. */
function assertNoAnswerLeak(value: unknown, solved: Array<string> = []) {
  const json = JSON.stringify(value);
  const secrets = WORDS.map((w) => w.answer).filter((a) => !solved.includes(a));
  for (const secret of secrets.flatMap((a) => [a, a.toLowerCase()])) {
    assert.ok(!json.includes(secret), `response leaked ${secret}: ${json}`);
  }
}

// ---------------------------------------------------------------------------
// feedback
// ---------------------------------------------------------------------------

test("normalizeGuess uppercases, drops spaces and rejects non-letters", () => {
  assert.equal(normalizeGuess(" see you  at cu "), "SEEYOUATCU");
  assert.equal(normalizeGuess("Admission"), "ADMISSION");
  assert.equal(normalizeGuess("ADM1SSION"), null);
  assert.equal(normalizeGuess("ADMISSIÖN"), null);
  assert.equal(normalizeGuess("   "), null);
  assert.equal(normalizeGuess("A".repeat(129)), null);
});

test("evaluateGuess marks correct, present and absent", () => {
  assert.deepEqual(evaluateGuess("CRANE", "CRANE"), Array(5).fill("correct"));
  assert.deepEqual(evaluateGuess("NACRE", "CRANE"), [
    "present",
    "present",
    "present",
    "present",
    "correct",
  ]);
  assert.deepEqual(evaluateGuess("XXXXX", "CRANE"), Array(5).fill("absent"));
});

test("evaluateGuess does not over-report repeated letters", () => {
  // Answer has one E; the exact match takes it, the other E is absent.
  assert.deepEqual(evaluateGuess("EERIE", "CRANE"), [
    "absent",
    "absent",
    "present",
    "absent",
    "correct",
  ]);
  // Two S in the answer, three in the guess: only two are credited.
  assert.deepEqual(evaluateGuess("SSSXXXXXX", "ADMISSION"), [
    "present",
    "present",
    "absent",
    "absent",
    "absent",
    "absent",
    "absent",
    "absent",
    "absent",
  ]);
});

// ---------------------------------------------------------------------------
// input parsing
// ---------------------------------------------------------------------------

test("parseAnswerInput rejects bad shapes", () => {
  assert.equal(parseAnswerInput(null).ok, false);
  assert.equal(parseAnswerInput([]).ok, false);
  assert.equal(parseAnswerInput({ day: 4, answer: "A" }).ok, false);
  assert.equal(parseAnswerInput({ day: "1", answer: "A" }).ok, false);
  assert.equal(parseAnswerInput({ day: 1.5, answer: "A" }).ok, false);
  assert.equal(parseAnswerInput({ day: 1 }).ok, false);
  assert.deepEqual(parseAnswerInput({ day: 2, answer: "x" }), {
    ok: true,
    value: { day: 2, raw: "x" },
  });
  assert.equal(parseBonusInput({ guess: 1 }).ok, false);
  assert.equal(parseBonusInput({ guess: "abc" }).ok, true);
});

// ---------------------------------------------------------------------------
// status
// ---------------------------------------------------------------------------

test("status: days before 18:00 are locked with no hint", async () => {
  const { repo } = createRepo();
  const s = await getWordleStatus(repo, CAMPER, at(1, "17:59"));
  assert.equal(s.currentDay, null);
  assert.deepEqual(
    s.days.map((d) => d.state),
    ["locked", "locked", "locked"],
  );
  assert.ok(s.days.every((d) => d.hint === null));
  assert.deepEqual(s.days[2].pattern, [7]);
  assert.equal(s.days[2].totalLength, 7);
  assert.deepEqual(s.bonus.pattern, [4, 7]);
  assert.equal(s.bonus.totalLength, 11);
  assert.equal(s.bonus.state, "locked");
  assert.equal(s.bonus.hint, null);
  assertNoAnswerLeak(s);
});

test("status: an open day shows its hint; past unanswered days are closed", async () => {
  const { repo } = createRepo();
  const s = await getWordleStatus(repo, CAMPER, at(2, "18:00"));
  assert.equal(s.currentDay, 2);
  assert.deepEqual(
    s.days.map((d) => d.state),
    ["closed", "open", "locked"],
  );
  assert.equal(s.days[1].hint, "hint 2");
  assert.equal(s.days[0].hint, "hint 1");
  assert.equal(s.days[0].awardsGear, true);
  assert.equal(s.days[2].awardsGear, false);
  assertNoAnswerLeak(s);
});

test("status: answered day carries per-letter feedback but not the answer", async () => {
  const { repo } = createRepo();
  await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "ADMISSIOX" },
    at(1, "19:00"),
  );
  const s = await getWordleStatus(repo, CAMPER, at(1, "19:01"));
  assert.equal(s.days[0].state, "answered");
  assert.equal(s.days[0].submission?.guess, "ADMISSIOX");
  assert.equal(s.days[0].submission?.isCorrect, false);
  assert.equal(s.days[0].submission?.feedback.at(-1), "absent");
  assertNoAnswerLeak(s);
});

test("status: only Days 1-3 are listed; a Day 4 row is ignored", async () => {
  const { repo } = createRepo();
  const s = await getWordleStatus(repo, CAMPER, at(4, "19:00"));
  assert.deepEqual(
    s.days.map((d) => d.day),
    [1, 2, 3],
  );
  assert.equal(s.currentDay, null);
});

test("status: answered stays answered after closes_at", async () => {
  const { repo } = createRepo();
  await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "ADMISSIOX" },
    at(1, "19:00"),
  );
  const s = await getWordleStatus(repo, CAMPER, at(2, "09:00"));
  assert.equal(s.days[0].state, "answered");
});

// ---------------------------------------------------------------------------
// answer
// ---------------------------------------------------------------------------

test("answer: correct submission returns all-correct feedback", async () => {
  const { repo } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "admission" },
    at(1, "18:30"),
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.body.isCorrect, true);
  assert.deepEqual(r.body.feedback, Array(9).fill("correct"));
  assert.equal(r.body.bonusUnlocked, false);
});

test("answer: wrong guess response does not leak the answer", async () => {
  const { repo } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "ZZZZZZZZZ" },
    at(1, "18:30"),
  );
  assert.equal(r.ok, true);
  assertNoAnswerLeak(r);
});

test("answer: before opens_at returns NOT_OPEN_YET", async () => {
  const { repo, submissions } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 2, raw: "SIXSEVEN" },
    at(2, "17:59"),
  );
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, "NOT_OPEN_YET");
  assert.equal(submissions.size, 0);
});

test("answer: at or after closes_at returns CLOSED", async () => {
  const { repo, submissions } = createRepo();
  for (const when of [at(1, "23:59"), at(2, "10:00")]) {
    const r = await submitWordleAnswer(
      repo,
      CAMPER,
      { day: 1, raw: "ADMISSION" },
      when,
    );
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "CLOSED");
  }
  assert.equal(submissions.size, 0);
});

test("answer: 23:58:59 is still open", async () => {
  const { repo } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "ADMISSION" },
    new Date(`${day(1)}T23:58:59+07:00`),
  );
  assert.equal(r.ok, true);
});

test("answer: wrong length returns INVALID_LENGTH and stores nothing", async () => {
  const { repo, submissions } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 3, raw: "NIAO KA" },
    at(3, "19:00"),
  );
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.code, "INVALID_LENGTH");
    assert.deepEqual(r.details, { expectedLength: "7", receivedLength: "6" });
  }
  assert.equal(submissions.size, 0);
});

test("answer: non-letters return VALIDATION_ERROR", async () => {
  const { repo } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "ADMISSI0N" },
    at(1, "19:00"),
  );
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, "VALIDATION_ERROR");
});

test("answer: second submission returns ALREADY_ANSWERED", async () => {
  const { repo } = createRepo();
  const input = { day: 1 as const, raw: "ADMISSIOX" };
  assert.equal(
    (await submitWordleAnswer(repo, CAMPER, input, at(1, "19:00"))).ok,
    true,
  );
  const again = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 1, raw: "ADMISSION" },
    at(1, "19:01"),
  );
  assert.equal(again.ok, false);
  if (!again.ok) assert.equal(again.code, "ALREADY_ANSWERED");
});

test("answer: concurrent submissions store exactly one", async () => {
  const { repo, submissions } = createRepo();
  const results = await Promise.all(
    ["ADMISSION", "ADMISSIOX", "ZZZZZZZZZ", "AAAAAAAAA"].map((raw) =>
      submitWordleAnswer(repo, CAMPER, { day: 1, raw }, at(1, "19:00")),
    ),
  );
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.ok(
    results
      .filter((r) => !r.ok)
      .every((r) => !r.ok && r.code === "ALREADY_ANSWERED"),
  );
  assert.equal(submissions.size, 1);
});

test("answer: camper without a house is FORBIDDEN", async () => {
  const { repo } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    { camperId: "c", houseId: null },
    { day: 1, raw: "ADMISSION" },
    at(1, "19:00"),
  );
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, "FORBIDDEN");
});

test("answer: correct Day 3 unlocks the bonus", async () => {
  const { repo } = createRepo();
  const r = await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 3, raw: "NIAOKAI" },
    at(3, "20:00"),
  );
  assert.equal(r.ok && r.body.bonusUnlocked, true);
  const s = await getWordleStatus(repo, CAMPER, at(3, "20:01"));
  assert.equal(s.bonus.state, "unlocked");
  assert.equal(s.bonus.hint, "bonus hint");
  assert.deepEqual(s.bonus.pattern, [4, 7]);
});

// ---------------------------------------------------------------------------
// bonus
// ---------------------------------------------------------------------------

test("bonus: locked until Day 3 is answered", async () => {
  const { repo, guesses } = createRepo();
  const r = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM SKIBIDI" },
    at(3, "19:00"),
  );
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, "BONUS_LOCKED");
  assert.equal(guesses.length, 0);
});

test("bonus: stays locked when Day 3 was answered wrong", async () => {
  const { repo } = createRepo();
  await submitWordleAnswer(
    repo,
    CAMPER,
    { day: 3, raw: "NIAOKAX" },
    at(3, "19:00"),
  );
  const r = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM SKIBIDI" },
    at(3, "19:10"),
  );
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, "BONUS_LOCKED");
  const s = await getWordleStatus(repo, CAMPER, at(3, "19:11"));
  assert.equal(s.bonus.state, "locked");
  assert.equal(s.bonus.hint, null);
});

test("bonus: wrong guesses are unlimited and do not leak the answer", async () => {
  const { repo, guesses, solves } = createRepo();
  await solveDay3(repo);
  for (let i = 0; i < 3; i++) {
    const r = await submitWordleBonusGuess(
      repo,
      CAMPER,
      { raw: "ITIM SKIBIDX" },
      at(3, "20:10"),
    );
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.body.isCorrect, false);
      assert.equal(r.body.solved, false);
    }
    assertNoAnswerLeak(r);
  }
  assert.equal(guesses.length, 3);
  assert.equal(solves.size, 0);
  const s = await getWordleStatus(repo, CAMPER, at(3, "20:11"));
  assert.equal(s.bonus.guesses.length, 3);
  assertNoAnswerLeak(s, ["NIAOKAI"]);
});

test("bonus: first correct guess records the solve once", async () => {
  const { repo, solves } = createRepo();
  await solveDay3(repo);
  const first = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "itim skibidi" },
    at(3, "20:10"),
  );
  assert.equal(first.ok && first.body.solved, true);
  const solvedAt = solves.get(CAMPER.camperId);
  const second = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIMSKIBIDI" },
    at(3, "20:20"),
  );
  assert.equal(second.ok && second.body.solved, true);
  assert.equal(solves.size, 1);
  assert.equal(solves.get(CAMPER.camperId), solvedAt);
  const s = await getWordleStatus(repo, CAMPER, at(3, "20:21"));
  assert.equal(s.bonus.state, "solved");
  assert.equal(s.bonus.solvedAt, solvedAt);
});

test("bonus: rapid guesses are RATE_LIMITED with retryAfter", async () => {
  const { repo, guesses } = createRepo({ enforceRateLimit: true });
  await solveDay3(repo);
  const first = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM SKIBIDX" },
    at(3, "20:10"),
  );
  assert.equal(first.ok, true);
  const second = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM SKIBIDI" },
    at(3, "20:10"),
  );
  assert.equal(second.ok, false);
  if (!second.ok) {
    assert.equal(second.code, "RATE_LIMITED");
    assert.equal(second.retryAfter, 5);
  }
  assert.equal(guesses.length, 1);
});

test("bonus: wrong length does not consume the rate limit", async () => {
  const { repo } = createRepo({ enforceRateLimit: true });
  await solveDay3(repo);
  const bad = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM" },
    at(3, "20:10"),
  );
  assert.equal(!bad.ok && bad.code, "INVALID_LENGTH");
  const good = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM SKIBIDX" },
    at(3, "20:10"),
  );
  assert.equal(good.ok, true);
});

test("bonus: after its closes_at returns CLOSED", async () => {
  const { repo } = createRepo();
  await solveDay3(repo);
  const r = await submitWordleBonusGuess(
    repo,
    CAMPER,
    { raw: "ITIM SKIBIDI" },
    at(3, "23:59"),
  );
  assert.equal(!r.ok && r.code, "CLOSED");
});

test("after Day 3 23:59 every answer and bonus submission is CLOSED", async () => {
  const { repo, submissions, guesses } = createRepo();
  await solveDay3(repo);
  const unlocked = CAMPER;
  const locked = { camperId: "camper-2", houseId: "house-1" };
  const noHouse = { camperId: "camper-3", houseId: null };
  for (const when of [at(3, "23:59"), at(4, "19:00")]) {
    for (const d of [1, 2, 3] as const) {
      const r = await submitWordleAnswer(
        repo,
        locked,
        { day: d, raw: WORDS[d - 1].answer },
        when,
      );
      assert.equal(!r.ok && r.code, "CLOSED", `day ${d}`);
    }
    for (const camper of [unlocked, locked, noHouse]) {
      const r = await submitWordleBonusGuess(
        repo,
        camper,
        { raw: "ITIMSKIBIDI" },
        when,
      );
      assert.equal(!r.ok && r.code, "CLOSED", camper.camperId);
    }
  }
  assert.equal(submissions.size, 1);
  assert.equal(guesses.length, 0);
});

// ---------------------------------------------------------------------------
// http
// ---------------------------------------------------------------------------

test("wordleErrorResponse maps codes to status and sets Retry-After", async () => {
  const limited = wordleErrorResponse({
    ok: false,
    code: "RATE_LIMITED",
    retryAfter: 4,
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "4");
  assert.equal(limited.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await limited.json(), {
    error: { code: "RATE_LIMITED", retryAfter: 4 },
  });

  const expected: Array<
    [Parameters<typeof wordleErrorResponse>[0]["code"], number]
  > = [
    ["NOT_OPEN_YET", 409],
    ["ALREADY_ANSWERED", 409],
    ["CLOSED", 409],
    ["BONUS_LOCKED", 403],
    ["INVALID_LENGTH", 400],
    ["VALIDATION_ERROR", 400],
  ];
  for (const [code, status] of expected) {
    assert.equal(wordleErrorResponse({ ok: false, code }).status, status);
  }
});
