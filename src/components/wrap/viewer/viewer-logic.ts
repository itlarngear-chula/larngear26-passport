import {
  filterRenderableSlides,
  type KnownWrapSlide,
  type KnownWrapSlideType,
  type WrapSlide,
} from "@/types/wrap";
import type { WrapSlideRegistry } from "./types";

export const DEFAULT_SLIDE_DURATION_MS = 9000;
export const HOLD_PAUSE_THRESHOLD_MS = 180;
export const SWIPE_THRESHOLD_PX = 40;

/**
 * Resolves the ordered list of playable slides:
 * - skips `hidden: true`
 * - skips unknown slide types
 * - skips stat slides with `null` values (keeping `0`)
 * - when a `registry` is supplied, skips any slide type with no registered component
 */
export function resolveViewerSlides(
  slides: ReadonlyArray<WrapSlide>,
  registry?: WrapSlideRegistry,
): Array<KnownWrapSlide> {
  const renderable = filterRenderableSlides(slides);
  if (!registry) return renderable;
  return renderable.filter((slide) =>
    Boolean(registry[slide.type as KnownWrapSlideType]),
  );
}

/**
 * Determines whether the auto-advance timer should run on the current slide.
 * - `cover` waits for the user's swipe-up / tap to begin.
 * - `staff_letter` waits so campers can read long letters at their own pace.
 * - `closing` stays open so the user can choose Replay or Back to Home.
 * - `share_card` stays open while the camper saves or shares the card.
 * - `reducedMotion`, `isPaused`, and `isNavigationLocked` (closed envelope)
 *   all stop auto-advance cleanly.
 */
export function shouldAutoAdvanceSlide(
  slide: KnownWrapSlide | undefined,
  options: {
    reducedMotion: boolean;
    isPaused: boolean;
    isNavigationLocked: boolean;
  },
): boolean {
  if (!slide) return false;
  if (
    slide.type === "cover" ||
    slide.type === "staff_letter" ||
    slide.type === "closing" ||
    slide.type === "share_card"
  ) {
    return false;
  }
  if (options.reducedMotion || options.isPaused || options.isNavigationLocked) {
    return false;
  }
  return true;
}

export function clampSlideIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  if (index < 0) return 0;
  if (index >= total) return total - 1;
  return index;
}

export function computeProgressPercent(
  elapsedMs: number,
  durationMs: number = DEFAULT_SLIDE_DURATION_MS,
): number {
  if (durationMs <= 0) return 100;
  const clamped = Math.max(0, Math.min(elapsedMs, durationMs));
  return Math.round((clamped / durationMs) * 1000) / 10;
}
