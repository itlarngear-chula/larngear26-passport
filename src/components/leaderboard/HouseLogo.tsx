import Image from "next/image";
import { HOUSE_THEME_KEYS, getHouseTheme } from "@/config/house-themes";
import { cn } from "@/lib/cn";

// Posters 2, 4 and 7 are tall (320x589) and fill their width. The others sit
// in a 320x320 canvas with empty sides, so they are zoomed in to fill the circle.
const TALL_POSTERS = new Set(["house-2", "house-4", "house-7"]);

function isHouseThemeKey(key: string | null): key is string {
  return (HOUSE_THEME_KEYS as ReadonlyArray<string | null>).includes(key);
}

/** The house poster cropped to a circle; a theme-colour circle without one. */
export function HouseLogo({
  themeKey,
  className,
}: {
  themeKey: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-full",
        className,
      )}
      style={{ backgroundColor: getHouseTheme(themeKey).tokens.primary }}
    >
      {isHouseThemeKey(themeKey) && (
        <Image
          src={`/images/houses/${themeKey}.png`}
          alt=""
          fill
          sizes="112px"
          className={cn(
            "object-cover",
            TALL_POSTERS.has(themeKey)
              ? "object-[50%_22%]"
              : "origin-[50%_30%] scale-[1.9]",
          )}
        />
      )}
    </span>
  );
}
