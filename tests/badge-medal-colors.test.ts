import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_MEDAL_COLOR,
  MEDAL_COLORS,
  medalColor,
} from "@/components/badges/medal-colors";

test("every booth art file has a medal colour", () => {
  const slugs = readdirSync("public/images/badges/booths")
    .filter((file) => file.endsWith(".webp"))
    .map((file) => file.replace(/\.webp$/, ""));
  assert.equal(slugs.length, 18);
  for (const slug of slugs) {
    assert.match(MEDAL_COLORS[slug] ?? "", /^#[0-9a-f]{6}$/, slug);
  }
});

test("medalColor reads the department from the art path", () => {
  assert.equal(
    medalColor("/images/badges/booths/adme.webp"),
    MEDAL_COLORS.adme,
  );
  assert.equal(
    medalColor("/images/badges/badge-icon.png"),
    DEFAULT_MEDAL_COLOR,
  );
  assert.equal(
    medalColor("/images/badges/booths/unknown.webp"),
    DEFAULT_MEDAL_COLOR,
  );
  assert.equal(medalColor(null), DEFAULT_MEDAL_COLOR);
});
