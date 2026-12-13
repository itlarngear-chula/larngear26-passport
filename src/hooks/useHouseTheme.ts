"use client";

import { useContext } from "react";
import {
  HouseThemeContext,
  type HouseThemeContextValue,
} from "@/components/providers/HouseThemeProvider";

/**
 * The current house theme. Style with the tokens (`bg-house-primary`,
 * `var(--house-primary)`); read `theme.tokens` only where CSS can't
 * reach, e.g. a canvas or a <meta name="theme-color">.
 * Must be used under <HouseThemeProvider>.
 */
export function useHouseTheme(): HouseThemeContextValue {
  const ctx = useContext(HouseThemeContext);
  if (!ctx)
    throw new Error("useHouseTheme must be used inside <HouseThemeProvider>");
  return ctx;
}
