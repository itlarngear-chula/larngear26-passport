import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  createGearFormulas,
  type GearFormulaConfig,
} from "../src/lib/gear/formulas";

const config = {
  wordle_daily_cap: 250,
  wordle_bonus_cap: 500,
  waste_sorting_cap: 1000,
  badge_cap: 500,
  mini_game_total_cap: 3000,
  waste_sorting_reference_score: 200,
  badge_booth_count: 18,
  rounding_step: 10,
} satisfies GearFormulaConfig;
const formulas = createGearFormulas(config);

const boothScans = (camperId: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    camperId,
    boothId: String(index),
  }));

test("matches hand-calculated targets for two houses across all four sources", () => {
  // House A has four members. The best waste scores contribute 200 + 100 + 0 + 0.
  assert.equal(formulas.wordleDaily(4, 2), 130);
  assert.equal(formulas.wordleBonus(4, 1), 130);
  assert.equal(
    formulas.wasteSorting(4, [
      [10, 250, 100],
      [80, 100],
    ]),
    380,
  );
  const scansA = [...boothScans("a", 18), ...boothScans("b", 9)];
  assert.equal(formulas.badge(4, [...scansA, scansA[0]]), 190);

  // House B has five members. It has 9 unique scans out of 90 possible.
  assert.equal(formulas.wordleDaily(5, 1), 50);
  assert.equal(formulas.wordleBonus(5, 3), 300);
  assert.equal(formulas.wasteSorting(5, [[100, 150], [50], [200]]), 400);
  assert.equal(formulas.badge(5, boothScans("c", 9)), 50);
});

test("returns zero for empty houses and for houses with no results", () => {
  assert.equal(formulas.wasteSorting(0, [[100]]), 0);
  for (const members of [0, 8]) {
    assert.equal(formulas.wordleDaily(members, 0), 0);
    assert.equal(formulas.wordleBonus(members, 0), 0);
    assert.equal(formulas.wasteSorting(members, []), 0);
    assert.equal(formulas.badge(members, []), 0);
  }
});

test("caps each source and the configured defaults sum to the total over four Wordle days", () => {
  const daily = formulas.wordleDaily(1, 2);
  const bonus = formulas.wordleBonus(1, 2);
  const waste = formulas.wasteSorting(1, [[30000]]);
  const badge = formulas.badge(1, boothScans("a", 19));
  assert.deepEqual([daily, bonus, waste, badge], [250, 500, 1000, 500]);
  assert.equal(4 * daily + bonus + waste + badge, config.mini_game_total_cap);

  const oddCap = createGearFormulas({ ...config, wordle_daily_cap: 255 });
  assert.equal(oddCap.wordleDaily(1, 1), 255);
});

test("uses supplied constants for rounding, caps, reference score and booth count", () => {
  const changed = createGearFormulas({
    ...config,
    rounding_step: 5,
    wordle_daily_cap: 260,
    wordle_bonus_cap: 450,
    waste_sorting_cap: 800,
    waste_sorting_reference_score: 100,
    badge_cap: 400,
    badge_booth_count: 8,
  });
  assert.equal(changed.wordleDaily(3, 1), 85);
  assert.equal(changed.wordleBonus(4, 1), 115);
  assert.equal(changed.wasteSorting(2, [[100]]), 400);
  assert.equal(changed.badge(2, boothScans("a", 4)), 100);
});

test("rejects invalid configuration, malformed counts and more than three plays", () => {
  for (const value of [
    0,
    -1,
    1.5,
    Infinity,
    NaN,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.throws(
      () => createGearFormulas({ ...config, rounding_step: value }),
      RangeError,
    );
  }
  assert.throws(
    () => createGearFormulas({ ...config, mini_game_total_cap: 0 }),
    RangeError,
  );
  assert.throws(() => formulas.wordleDaily(-1, 0), RangeError);
  assert.throws(() => formulas.wordleBonus(2, 0.5), RangeError);
  assert.throws(() => formulas.wasteSorting(1, [[1, 2, 3, 4]]), RangeError);
  assert.throws(() => formulas.wasteSorting(1, [[10], [20]]), RangeError);
  assert.throws(() => formulas.wasteSorting(1, [[-1]]), RangeError);
});

test("recalculates the same target without changing the input scores", () => {
  const scores = Object.freeze([Object.freeze([200, 0, 125])]);
  assert.equal(formulas.wasteSorting(2, scores), 500);
  assert.equal(formulas.wasteSorting(2, scores), 500);
  assert.deepEqual(scores, [[200, 0, 125]]);
});
