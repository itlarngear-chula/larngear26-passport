import type { CSSProperties } from "react";

/**
 * House themes: the one place house colors live (IT-02-FE-02).
 *
 * Each theme sets the same semantic tokens, exposed as CSS variables
 * (`--house-primary`, ...) and Tailwind colors (`bg-house-primary`, ...).
 * Components use the tokens, never these hex values. See
 * docs/frontend/house-theme.md.
 *
 * Colors: the camp's house colors (`primary`, one per house). The other
 * tokens are derived from it: `soft` is 15% primary on white, `onSoft` is
 * primary darkened toward BLACK, and `onPrimary` is whichever of WHITE and
 * BLACK contrasts more.
 *
 * Keys match `houses.theme_key` (data/houses-seed.json) and `primary`
 * matches `houses.color`; tests/house-themes.test.ts checks both, and that
 * every text/background pair passes WCAG AA (4.5:1).
 */

export const HOUSE_THEME_KEYS = [
  "house-1",
  "house-2",
  "house-3",
  "house-4",
  "house-5",
  "house-6",
  "house-7",
  "house-8",
] as const;

export type HouseThemeKey = (typeof HOUSE_THEME_KEYS)[number];

/** The token set every theme defines. Add a token here, then in every theme. */
export type HouseThemeTokens = {
  /** Brand fill: headers, primary buttons, badges. */
  primary: string;
  /** Text and icons on `primary`. */
  onPrimary: string;
  /** Light tint of primary: cards, chips, section backgrounds. */
  soft: string;
  /** Text and icons on `soft`; also house-colored text on white. */
  onSoft: string;
};

export type HouseTheme = {
  /** A house key, or "fallback" when the camper has no (known) house. */
  key: HouseThemeKey | "fallback";
  tokens: HouseThemeTokens;
};

// Shared on-colors, from the global tokens (base/white, base/black).
const WHITE = "#FFFFFF";
const BLACK = "#060714";

export const HOUSE_THEMES: Readonly<Record<HouseThemeKey, HouseTheme>> = {
  "house-1": {
    key: "house-1",
    tokens: {
      primary: "#009440",
      onPrimary: BLACK,
      soft: "#D9EFE2",
      onSoft: "#043F26",
    },
  },
  "house-2": {
    key: "house-2",
    tokens: {
      primary: "#FE2510",
      onPrimary: BLACK,
      soft: "#FFDEDB",
      onSoft: "#691312",
    },
  },
  "house-3": {
    key: "house-3",
    tokens: {
      primary: "#FFCC33",
      onPrimary: BLACK,
      soft: "#FFF7E0",
      onSoft: "#5D4C1F",
    },
  },
  "house-4": {
    key: "house-4",
    tokens: {
      primary: "#FFFF66",
      onPrimary: BLACK,
      soft: "#FFFFE8",
      onSoft: "#51512D",
    },
  },
  "house-5": {
    key: "house-5",
    tokens: {
      primary: "#27548A",
      onPrimary: WHITE,
      soft: "#DFE5ED",
      onSoft: "#132643",
    },
  },
  "house-6": {
    key: "house-6",
    tokens: {
      primary: "#B22222",
      onPrimary: WHITE,
      soft: "#F3DEDE",
      onSoft: "#4B121A",
    },
  },
  "house-7": {
    key: "house-7",
    tokens: {
      primary: "#33CCFF",
      onPrimary: BLACK,
      soft: "#E0F7FF",
      onSoft: "#185672",
    },
  },
  "house-8": {
    key: "house-8",
    tokens: {
      primary: "#FCCDEB",
      onPrimary: BLACK,
      soft: "#FFF8FC",
      onSoft: "#5C4C5F",
    },
  },
};

/** No house yet, or an unknown theme_key: the app's own navy (background/500). */
export const FALLBACK_HOUSE_THEME: HouseTheme = {
  key: "fallback",
  tokens: {
    primary: "#1F2A6A",
    onPrimary: WHITE,
    soft: "#DBDDE7",
    onSoft: "#101536",
  },
};

/** Token name → CSS variable. Tailwind maps these in globals.css. */
export const HOUSE_CSS_VARS: Readonly<Record<keyof HouseThemeTokens, string>> =
  {
    primary: "--house-primary",
    onPrimary: "--house-on-primary",
    soft: "--house-soft",
    onSoft: "--house-on-soft",
  };

export function isHouseThemeKey(value: unknown): value is HouseThemeKey {
  return (
    typeof value === "string" &&
    (HOUSE_THEME_KEYS as ReadonlyArray<string>).includes(value)
  );
}

/** The theme for a `houses.theme_key`; the fallback for null or unknown. */
export function getHouseTheme(themeKey: string | null | undefined): HouseTheme {
  return isHouseThemeKey(themeKey)
    ? HOUSE_THEMES[themeKey]
    : FALLBACK_HOUSE_THEME;
}

/** `{ "--house-primary": "#...", ... }` for a theme. */
export function houseThemeVars(theme: HouseTheme): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [token, name] of Object.entries(HOUSE_CSS_VARS))
    vars[name] = theme.tokens[token as keyof HouseThemeTokens];
  return vars;
}

/**
 * Inline style that scopes a house's tokens to one subtree, e.g. a card for
 * another house in a list: `<div style={houseThemeStyle("house-3")}>`.
 */
export function houseThemeStyle(
  themeKey: string | null | undefined,
): CSSProperties {
  return houseThemeVars(getHouseTheme(themeKey)) as CSSProperties;
}
