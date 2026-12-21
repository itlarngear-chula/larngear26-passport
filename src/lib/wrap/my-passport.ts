import type { CamperBadgeCollectionResponse } from "@/types/badges";
import type { WrapMyPassportSlide, WrapSlide } from "@/types/wrap";

export const MY_PASSPORT_SLIDE_ID = "my-passport";

/**
 * Builds the camper's own passport slide from `GET /api/badges/me`.
 * Returns null when there is nothing to show (no collection or no booths).
 */
export function buildMyPassportSlide(
  collection: CamperBadgeCollectionResponse | undefined,
): WrapMyPassportSlide | null {
  if (!collection || collection.badges.length === 0) return null;
  const stamps = [...collection.badges]
    .sort((a, b) => a.number - b.number)
    .map(({ id, abbreviation, badgeImage, earned }) => ({
      id,
      abbreviation,
      badgeImage,
      earned,
    }));
  return {
    id: MY_PASSPORT_SLIDE_ID,
    type: "my_passport",
    earnedCount: stamps.filter((stamp) => stamp.earned).length,
    totalCount: stamps.length,
    stamps,
  };
}

/**
 * Puts the passport right after the house Badges slide. If Admin hid that
 * slide or it has no data, it follows the camp intro, then the cover.
 */
export function withMyPassportSlide(
  slides: ReadonlyArray<WrapSlide>,
  passport: WrapMyPassportSlide | null,
): Array<WrapSlide> {
  const result = slides.filter((slide) => slide.type !== "my_passport");
  if (!passport) return result;

  const visible = (type: string) =>
    result.findIndex(
      (slide) =>
        slide.type === type &&
        !slide.hidden &&
        !(type === "badges" && "count" in slide && slide.count === null),
    );
  const anchor = [
    visible("badges"),
    visible("camp_intro"),
    visible("cover"),
  ].find((index) => index >= 0);
  result.splice(anchor === undefined ? 0 : anchor + 1, 0, passport);
  return result;
}
