import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  FALLBACK_HOUSE_THEME,
  HOUSE_CSS_VARS,
  HOUSE_THEME_KEYS,
  HOUSE_THEMES,
  getHouseTheme,
  houseThemeStyle,
  type HouseTheme,
} from "../src/config/house-themes.ts";

type SeedHouse = { theme_key: string; color: string };

const seed = JSON.parse(
  readFileSync(resolve(process.cwd(), "data/houses-seed.json"), "utf8"),
) as { houses: Array<SeedHouse> };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const allThemes: Array<HouseTheme> = [
  ...Object.values(HOUSE_THEMES),
  FALLBACK_HOUSE_THEME,
];

test("there is a theme for each of the 8 seeded houses, keyed by theme_key", () => {
  assert.equal(HOUSE_THEME_KEYS.length, 8);
  assert.deepEqual(
    seed.houses.map((h) => h.theme_key).sort(),
    [...HOUSE_THEME_KEYS].sort(),
  );
  for (const key of HOUSE_THEME_KEYS) assert.equal(HOUSE_THEMES[key].key, key);
});

test("each theme's primary is the house's seeded color", () => {
  for (const house of seed.houses) {
    const theme = getHouseTheme(house.theme_key);
    assert.equal(
      theme.tokens.primary.toUpperCase(),
      house.color.toUpperCase(),
      house.theme_key,
    );
  }
});

test("every token is a 6-digit hex in every theme", () => {
  for (const theme of allThemes)
    for (const [token, value] of Object.entries(theme.tokens))
      assert.match(value, /^#[0-9A-F]{6}$/, `${theme.key}.${token}`);
});

test("text/background pairs pass WCAG AA (4.5:1)", () => {
  for (const { key, tokens } of allThemes) {
    assert.ok(
      contrast(tokens.onPrimary, tokens.primary) >= 4.5,
      `${key}: onPrimary on primary`,
    );
    assert.ok(
      contrast(tokens.onSoft, tokens.soft) >= 4.5,
      `${key}: onSoft on soft`,
    );
    assert.ok(
      contrast(tokens.onSoft, "#FFFFFF") >= 4.5,
      `${key}: onSoft on white`,
    );
  }
});

test("null, unknown and malformed theme keys get the fallback", () => {
  for (const key of [null, undefined, "", "house-9", "House-1", "fallback"])
    assert.equal(getHouseTheme(key), FALLBACK_HOUSE_THEME, String(key));
});

test("houseThemeStyle sets every --house-* variable", () => {
  const style = houseThemeStyle("house-3") as Record<string, string>;
  assert.deepEqual(
    Object.keys(style).sort(),
    Object.values(HOUSE_CSS_VARS).sort(),
  );
  assert.equal(
    style["--house-primary"],
    HOUSE_THEMES["house-3"].tokens.primary,
  );
});

test("globals.css maps a Tailwind color to each --house-* variable", () => {
  const css = readFileSync(
    resolve(process.cwd(), "src/app/globals.css"),
    "utf8",
  );
  for (const name of Object.values(HOUSE_CSS_VARS)) {
    const color = name.replace(/^--/, "--color-");
    assert.ok(
      css.includes(`${color}: var(${name});`),
      `missing ${color}: var(${name})`,
    );
  }
});
