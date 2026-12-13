import type { CSSProperties } from "react";

/**
 * House themes: the one place house colors live (IT-02-FE-02).
 *
 * Each theme sets the same semantic tokens, exposed as CSS variables
 * (`--house-primary`, ...) and Tailwind colors (`bg-house-primary`, ...).
 * Components use the tokens, never these hex values. See
 * docs/frontend/house-theme.md.
 *
 * PLACEHOLDER COLORS: IT-02-UXUI-03 hasn't defined house theme colors yet.
 * Until it does, `primary` is the seeded `houses.color` and the other
 * tokens are derived from it. Replace the values when the token table lands.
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
      primary: "#3F3F95",
      onPrimary: WHITE,
      soft: "#E0E0EE",
      onSoft: "#1D1D48",
    },
  },
  "house-2": {
    key: "house-2",
    tokens: {
      primary: "#F43F5E",
      onPrimary: BLACK,
      soft: "#FDE0E5",
      onSoft: "#651D32",
    },
  },
  "house-3": {
    key: "house-3",
    tokens: {
      primary: "#FFA54A",
      onPrimary: BLACK,
      soft: "#FFF1E2",
      onSoft: "#6A462A",
    },
  },
  "house-4": {
    key: "house-4",
    tokens: {
      primary: "#10B981",
      onPrimary: BLACK,
      soft: "#D9F4EB",
      onSoft: "#0A4E40",
    },
  },
  "house-5": {
    key: "house-5",
    tokens: {
      primary: "#2120D4",
      onPrimary: WHITE,
      soft: "#DBDBF8",
      onSoft: "#111161",
    },
  },
  "house-6": {
    key: "house-6",
    tokens: {
      primary: "#E27EB4",
      onPrimary: BLACK,
      soft: "#FAEAF3",
      onSoft: "#5E3754",
    },
  },
  "house-7": {
    key: "house-7",
    tokens: {
      primary: "#093165",
      onPrimary: WHITE,
      soft: "#D8DEE6",
      onSoft: "#071834",
    },
  },
  "house-8": {
    key: "house-8",
    tokens: {
      primary: "#DBBCF5",
      onPrimary: BLACK,
      soft: "#F9F4FD",
      onSoft: "#5B4F6E",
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
