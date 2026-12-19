import assert from "node:assert/strict";
import test from "node:test";
import {
  WORDLE_WORD_SEEDS,
  phraseToAnswer,
  validateWordleSeedData,
  type WordleWordSeed,
} from "../scripts/seed-wordle.ts";

test("the seed has the 5 starting words with their patterns", () => {
  const { rows, errors } = validateWordleSeedData(WORDLE_WORD_SEEDS);
  assert.deepEqual(errors, []);
  assert.deepEqual(
    rows.map((r) => [r.kind, r.day, r.answer, r.pattern]),
    [
      ["daily", 1, "ADMISSION", [9]],
      ["daily", 2, "SIXSEVEN", [8]],
      ["daily", 3, "NIAOKAI", [7]],
      ["daily", 4, "SEEYOUATCU", [3, 3, 2, 2]],
      ["bonus", null, "ITIMSKIBIDI", [4, 7]],
    ],
  );
});

test("each daily word opens 18:00 and closes 23:59 Bangkok time", () => {
  const { rows } = validateWordleSeedData(WORDLE_WORD_SEEDS);
  for (const r of rows.filter((w) => w.kind === "daily")) {
    const date = `2026-12-${20 + r.day! + 1}`;
    // 18:00 and 23:59 +07:00 are 11:00 and 16:59 UTC on the same date.
    assert.equal(new Date(r.opens_at).toISOString(), `${date}T11:00:00.000Z`);
    assert.equal(new Date(r.closes_at).toISOString(), `${date}T16:59:00.000Z`);
  }
});

test("the bonus word spans Day 1 opening to Day 4 closing", () => {
  const { rows } = validateWordleSeedData(WORDLE_WORD_SEEDS);
  const bonus = rows.find((w) => w.kind === "bonus")!;
  assert.equal(
    new Date(bonus.opens_at).toISOString(),
    "2026-12-22T11:00:00.000Z",
  );
  assert.equal(
    new Date(bonus.closes_at).toISOString(),
    "2026-12-25T16:59:00.000Z",
  );
});

test("phraseToAnswer strips spaces and records word lengths", () => {
  assert.deepEqual(phraseToAnswer("SEE YOU AT CU"), {
    answer: "SEEYOUATCU",
    pattern: [3, 3, 2, 2],
  });
});

test("validateWordleSeedData rejects bad words", () => {
  const base: WordleWordSeed = {
    kind: "daily",
    day: 1,
    phrase: "OK",
    hint: null,
    opens_at: "2026-12-22T00:00:00+07:00",
    closes_at: "2026-12-23T00:00:00+07:00",
  };
  const { rows, errors } = validateWordleSeedData([
    { ...base, phrase: "lower" },
    { ...base, day: 5 },
    { ...base, day: 1, phrase: "TWO  SPACES" },
    { ...base, kind: "bonus", day: 2 },
    { ...base, day: 3, closes_at: base.opens_at },
    { ...base, day: 4, hint: "  " },
  ]);
  assert.equal(rows.length, 0);
  assert.ok(errors.some((e) => e.includes("uppercase")));
  assert.ok(errors.some((e) => e.includes("day 1-4")));
  assert.ok(errors.some((e) => e.includes("duplicate daily:1")));
  assert.ok(errors.some((e) => e.includes("bonus word has no day")));
  assert.ok(errors.some((e) => e.includes("before closes_at")));
  assert.ok(errors.some((e) => e.includes("hint")));
});

test("validateWordleSeedData requires a bonus word", () => {
  const { errors } = validateWordleSeedData(
    WORDLE_WORD_SEEDS.filter((w) => w.kind === "daily"),
  );
  assert.deepEqual(errors, ["The seed needs one bonus word."]);
});
