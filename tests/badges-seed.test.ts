import assert from "node:assert/strict";
import test from "node:test";
import {
  BADGE_BOOTH_SEEDS,
  MANUAL_CODE_PATTERN,
  validateBadgeSeedData,
} from "../scripts/seed-badges";

test("BADGE_BOOTH_SEEDS defines 18 valid booths with distinct unambiguous manual codes", () => {
  const result = validateBadgeSeedData(BADGE_BOOTH_SEEDS);
  assert.deepEqual(result.errors, []);
  assert.equal(result.booths.length, 18);

  const numbers = result.booths.map((b) => b.number);
  assert.deepEqual(
    numbers,
    Array.from({ length: 18 }, (_, i) => i + 1),
  );

  for (const booth of result.booths) {
    assert.match(booth.manual_code, MANUAL_CODE_PATTERN);
    assert.equal(/[OI01]/.test(booth.manual_code), false);
    assert.ok(booth.abbreviation.length > 0);
  }
});

test("validateBadgeSeedData rejects look-alike manual codes and duplicates", () => {
  const mutated = BADGE_BOOTH_SEEDS.map((b) => ({ ...b }));
  mutated[0].manual_code = "AB01OI23";
  mutated[1].manual_code = mutated[2].manual_code;

  const result = validateBadgeSeedData(mutated);
  assert.ok(
    result.errors.some((e) => e.includes('manual_code "AB01OI23"')),
    "Expected look-alike manual_code error",
  );
  assert.ok(
    result.errors.some((e) => e.includes("duplicate manual_code")),
    "Expected duplicate manual_code error",
  );
});
