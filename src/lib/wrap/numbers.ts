import type { WrapNumbers, WrapSlide } from "@/types/wrap";

/**
 * Slides whose numbers always come from the database. Admins can hide these
 * slides but not type their numbers.
 */
const AUTO_WRAP_SLIDE_TYPES: ReadonlyArray<string> = [
  "camp_intro",
  "badges",
  "game_score",
  "leaderboard",
  "house_messages",
];

export function isAutoWrapSlide(slide: WrapSlide): boolean {
  return AUTO_WRAP_SLIDE_TYPES.includes(slide.type);
}

/**
 * Puts the latest numbers on the slides in place of the saved ones. A number
 * that could not be read (`null`) keeps its saved value.
 */
export function applyWrapNumbers(
  slides: ReadonlyArray<WrapSlide>,
  numbers: WrapNumbers | null | undefined,
): Array<WrapSlide> {
  if (!numbers) return [...slides];
  return slides.map((slide) => {
    switch (slide.type) {
      case "camp_intro":
        return numbers.days === null ? slide : { ...slide, days: numbers.days };
      case "badges":
        return numbers.badges === null
          ? slide
          : { ...slide, count: numbers.badges };
      case "game_score":
        return { ...slide, points: numbers.points };
      case "leaderboard":
        return { ...slide, entries: numbers.leaderboard };
      case "house_messages":
        return { ...slide, count: numbers.messages };
      default:
        return slide;
    }
  });
}
