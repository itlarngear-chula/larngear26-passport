import { HOUSE_THEME_KEYS } from "@/config/house-themes";
import { WRAP_HOUSE_THEMES } from "@/mocks/wrap/fixtures";
import {
  isKnownWrapSlide,
  type KnownWrapSlide,
  type WrapShareCardDesign,
  type WrapShareCardSlide,
  type WrapSlide,
} from "@/types/wrap";

export const SHARE_CARD_SLIDE_ID = "share-card";

function isHouseThemeKey(key: string | null | undefined): key is string {
  return (HOUSE_THEME_KEYS as ReadonlyArray<string | null>).includes(
    key ?? null,
  );
}

/**
 * Turns a Wrap theme key into the house picture key ("house-1".."house-8").
 * Older data uses house names ("basil"), which share a theme with one of them.
 */
export function toHousePictureKey(
  themeKey: string | null | undefined,
): string | null {
  if (!themeKey) return null;
  const key = themeKey.trim().toLowerCase();
  if (isHouseThemeKey(key)) return key;
  const theme = WRAP_HOUSE_THEMES[key];
  if (!theme) return null;
  return (
    HOUSE_THEME_KEYS.find(
      (candidate) =>
        candidate !== null && WRAP_HOUSE_THEMES[candidate] === theme,
    ) ?? null
  );
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Builds the keepsake card from the slides the camper sees. Hidden slides
 * count as missing, so the card never shows a number Admin chose to hide.
 */
export function buildShareCardSlide(
  slides: ReadonlyArray<WrapSlide>,
  house: { name: string; themeKey: string | null | undefined },
): WrapShareCardSlide {
  const visible = slides.filter(
    (slide): slide is KnownWrapSlide =>
      !slide.hidden && isKnownWrapSlide(slide),
  );
  const find = <T extends KnownWrapSlide["type"]>(type: T) =>
    visible.find(
      (slide): slide is Extract<KnownWrapSlide, { type: T }> =>
        slide.type === type,
    );

  const intro = find("camp_intro");
  const badges = find("badges");
  const passport = find("my_passport");
  const messages = find("house_messages");
  const game = find("game_score");
  const leaderboard = find("leaderboard");
  const memories = find("memories");

  const entries = leaderboard?.entries ?? [];
  const mineIndex = entries.findIndex((entry) => entry.isMine);
  const mine = mineIndex >= 0 ? entries[mineIndex] : undefined;

  return {
    id: SHARE_CARD_SLIDE_ID,
    type: "share_card",
    houseName: house.name || intro?.houseName || "",
    houseThemeKey:
      toHousePictureKey(mine?.themeKey) ?? toHousePictureKey(house.themeKey),
    days: finite(intro?.days),
    badges: finite(badges?.count),
    passportEarned: passport ? passport.earnedCount : null,
    passportTotal: passport ? passport.totalCount : null,
    letters: finite(messages?.count),
    gamePoints: finite(game?.points),
    rank: mine ? mineIndex + 1 : null,
    rankTotal: mine ? entries.length : null,
    rankPoints: mine ? finite(mine.points) : null,
    photoUrls: (memories?.photos ?? []).flatMap((photo) =>
      photo.imageUrl ? [photo.imageUrl] : [],
    ),
  };
}

/** Adds the keepsake card as the very last slide (after the closing slide). */
export function withShareCardSlide(
  slides: ReadonlyArray<WrapSlide>,
  house: { name: string; themeKey: string | null | undefined },
): Array<WrapSlide> {
  const result = slides.filter((slide) => slide.type !== "share_card");
  if (result.length === 0) return result;
  result.push(buildShareCardSlide(result, house));
  return result;
}

/** "Larngear-Wrap-26-บาซิล-stars.png": safe on every phone's file system. */
export function shareCardFileName(
  houseName: string,
  design: WrapShareCardDesign,
): string {
  const house = houseName.replace(/[\\/:*?"<>|\s]+/g, "").slice(0, 40);
  return `Larngear-Wrap-26${house ? `-${house}` : ""}-${design}.png`;
}

/**
 * Picks up to `count` different photos in random order (Fisher-Yates), so
 * each time the Wrap opens the cards show other house memories.
 */
export function pickRandomPhotos(
  urls: ReadonlyArray<string>,
  count: number,
  random: () => number = Math.random,
): Array<string> {
  const pool = Array.from(new Set(urls));
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  return pool.slice(0, Math.max(0, count));
}
