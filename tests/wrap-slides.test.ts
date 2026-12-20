import assert from "node:assert/strict";
import test from "node:test";
import {
  WRAP_HOUSE_THEMES,
  formatWrapNumber,
  resolveWrapHouseTheme,
} from "@/components/wrap/theme/wrap-themes";
import { KNOWN_WRAP_SLIDE_TYPES } from "@/types/wrap";

test("formatWrapNumber formats numbers with thousands separators and handles 0/null safely", () => {
  assert.equal(formatWrapNumber(0), "0");
  assert.equal(formatWrapNumber(56), "56");
  assert.equal(formatWrapNumber(7890), "7,890");
  assert.equal(formatWrapNumber(1234567), "1,234,567");
  assert.equal(formatWrapNumber(null), "");
  assert.equal(formatWrapNumber(undefined), "");
  assert.equal(formatWrapNumber(Number.NaN), "");
});

test("all 8 house themes resolve with distinct accent colors and shared navy/cream base", () => {
  const keys = [
    "basil",
    "bazooka",
    "bamee",
    "banana",
    "babylon",
    "bartender",
    "baroque",
    "baboon",
  ];
  for (const key of keys) {
    const theme = resolveWrapHouseTheme(key);
    assert.equal(theme.background, "#081738");
    assert.equal(theme.text, "#FEFFED");
    assert.ok(theme.accentPrimary.startsWith("#"));
  }
  assert.equal(WRAP_HOUSE_THEMES.basil.accentPrimary, "#5CE094");
  assert.equal(WRAP_HOUSE_THEMES.bazooka.accentPrimary, "#FF7A70");
  assert.equal(WRAP_HOUSE_THEMES.bamee.accentPrimary, "#FFD666");
  assert.equal(WRAP_HOUSE_THEMES.banana.accentPrimary, "#FFF58A");
  assert.equal(WRAP_HOUSE_THEMES.babylon.accentPrimary, "#7DBBFF");
  assert.equal(WRAP_HOUSE_THEMES.bartender.accentPrimary, "#FF7892");
  assert.equal(WRAP_HOUSE_THEMES.baroque.accentPrimary, "#7BE0FF");
  assert.equal(WRAP_HOUSE_THEMES.baboon.accentPrimary, "#FCCDEB");
  assert.equal(KNOWN_WRAP_SLIDE_TYPES.length, 10);
});
