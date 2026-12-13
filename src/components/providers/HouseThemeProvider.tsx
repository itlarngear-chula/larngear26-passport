"use client";

import {
  createContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getHouseTheme,
  houseThemeVars,
  type HouseTheme,
  type HouseThemeKey,
} from "@/config/house-themes";
import { useProfile } from "@/hooks/useProfile";
import { isMockAuth } from "@/lib/auth/mock";
import { camperMockScenario } from "@/mocks/camper/mock-api";

export type HouseThemeContextValue = {
  /** The theme in effect: the camper's house, a preview, or the fallback. */
  theme: HouseTheme;
  /** The camper's own `houses.theme_key`; null with no house or no camper. */
  houseThemeKey: string | null;
  /** True when no known house theme applies. */
  isFallback: boolean;
  /**
   * Mock mode only (null otherwise): show another house's theme without
   * changing data or reloading. Pass null to go back to the camper's house.
   */
  previewHouse: ((key: HouseThemeKey | null) => void) | null;
  previewKey: HouseThemeKey | null;
};

export const HouseThemeContext = createContext<HouseThemeContextValue | null>(
  null,
);

const canPreview = isMockAuth || camperMockScenario !== null;

/** Writes the theme's CSS variables onto <html>, so portals get them too. */
function applyTheme(theme: HouseTheme) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(houseThemeVars(theme)))
    root.style.setProperty(name, value);
  root.dataset.house = theme.key;
}

/**
 * Applies the signed-in camper's house theme app-wide. Place under
 * <AuthProvider> and the QueryClientProvider. Admins, guests, campers
 * without a house and the loading state all get FALLBACK_HOUSE_THEME, which
 * layout.tsx also renders on <html> so the first paint is never unthemed.
 */
export function HouseThemeProvider({ children }: { children: ReactNode }) {
  const { data } = useProfile();
  const houseThemeKey = data?.house?.themeKey ?? null;
  const [previewKey, setPreviewKey] = useState<HouseThemeKey | null>(null);

  const theme = getHouseTheme(previewKey ?? houseThemeKey);

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Unmounting (tests, a future layout split) leaves <html> on the fallback.
  useLayoutEffect(() => () => applyTheme(getHouseTheme(null)), []);

  const value = useMemo<HouseThemeContextValue>(
    () => ({
      theme,
      houseThemeKey,
      isFallback: theme.key === "fallback",
      previewHouse: canPreview ? setPreviewKey : null,
      previewKey,
    }),
    [theme, houseThemeKey, previewKey],
  );

  return (
    <HouseThemeContext.Provider value={value}>
      {children}
    </HouseThemeContext.Provider>
  );
}
