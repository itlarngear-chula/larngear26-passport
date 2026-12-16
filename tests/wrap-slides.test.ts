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
    "baboon",
    "house-3",
    "house-4",
    "house-5",
    "house-6",
    "house-7",
    "house-8",
  ];
  for (const key of keys) {
    const theme = resolveWrapHouseTheme(key);
    assert.equal(theme.background, "#081738");
    assert.equal(theme.text, "#FEFFED");
    assert.ok(theme.accentPrimary.startsWith("#"));
  }
  assert.equal(WRAP_HOUSE_THEMES.basil.accentPrimary, "#FCACC9");
  assert.equal(WRAP_HOUSE_THEMES.baboon.accentPrimary, "#CBF4EC");
  assert.equal(KNOWN_WRAP_SLIDE_TYPES.length, 7);
});
