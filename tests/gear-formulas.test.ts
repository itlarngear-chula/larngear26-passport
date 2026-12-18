import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  createGearFormulas,
  type GearFormulaConfig,
} from "../src/lib/gear/formulas";

const config = {
  wordle_daily_cap: 10_000,
  waste_sorting_cap: 35_000,
  mini_game_total_cap: 135_000,
  waste_sorting_reference_score: 2_000,
  rounding_step: 100,
  gear_days: [1, 2, 3],
} satisfies GearFormulaConfig;
const formulas = createGearFormulas(config);

test("matches both houses, sources and days with missing members and rounding", () => {
  assert.equal(formulas.wasteSorting(1, 3, [4_000, 1_000]), 17_500);
  assert.equal(formulas.wasteSorting(2, 3, [333]), 1_900);
  assert.equal(formulas.wordleDaily(1, 3, 1), 3_300);
  assert.equal(formulas.wordleDaily(2, 3, 2), 6_700);

  for (const day of [1, 2, 3]) {
    assert.equal(formulas.wasteSorting(day, 1, [30_000]), 35_000);
    assert.equal(formulas.wordleDaily(day, 1, 2), 10_000);
  }
});

test("returns zero outside configured days and for houses without results", () => {
  for (const day of [0, 4, 5]) {
    assert.equal(formulas.wasteSorting(day, 1, [2_000]), 0);
    assert.equal(formulas.wordleDaily(day, 1, 1), 0);
  }
  for (const members of [0, 8]) {
    assert.equal(formulas.wasteSorting(1, members, []), 0);
    assert.equal(formulas.wordleDaily(1, members, 0), 0);
  }
  const dayOne = createGearFormulas({ ...config, gear_days: [1] });
  assert.equal(dayOne.wordleDaily(2, 1, 1), 0);
  assert.equal(dayOne.wasteSorting(2, 1, [2_000]), 0);
});

test("uses configured caps, rounding and reference score", () => {
  const changed = createGearFormulas({
    ...config,
    rounding_step: 50,
    wordle_daily_cap: 600,
    waste_sorting_cap: 800,
    waste_sorting_reference_score: 100,
  });
  assert.equal(changed.wordleDaily(1, 4, 1), 150);
  assert.equal(changed.wasteSorting(1, 2, [100]), 400);
  assert.equal(formulas.wasteSorting(1, 4, [400]), 1_800);
});

test("rejects invalid configuration and malformed source counts", () => {
  for (const rounding_step of [0, -1, 1.5, Infinity, NaN]) {
    assert.throws(
      () => createGearFormulas({ ...config, rounding_step }),
      RangeError,
    );
  }
  for (const gear_days of [[], [1, 1], [4], [1, 2, 4]]) {
    assert.throws(
      () => createGearFormulas({ ...config, gear_days }),
      RangeError,
    );
  }
  assert.throws(
    () => createGearFormulas({ ...config, mini_game_total_cap: 135_001 }),
    RangeError,
  );
  assert.throws(() => formulas.wordleDaily(1, -1, 0), RangeError);
  assert.throws(() => formulas.wordleDaily(1, 2, 0.5), RangeError);
  assert.throws(() => formulas.wasteSorting(1, 1, [10, 20]), RangeError);
  assert.throws(() => formulas.wasteSorting(1, 1, [-1]), RangeError);
});

test("recalculates without changing the input scores", () => {
  const scores = Object.freeze([2_000, 125]);
  assert.equal(formulas.wasteSorting(1, 2, scores), 18_600);
  assert.equal(formulas.wasteSorting(1, 2, scores), 18_600);
  assert.deepEqual(scores, [2_000, 125]);
});
