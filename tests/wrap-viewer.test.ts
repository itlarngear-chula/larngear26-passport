import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SLIDE_DURATION_MS,
  clampSlideIndex,
  computeProgressPercent,
  resolveViewerSlides,
  shouldAutoAdvanceSlide,
} from "@/components/wrap/viewer/viewer-logic";
import {
  MOCK_MISSING_DATA_SNAPSHOT,
  MOCK_WRAP_HOUSES,
  createMockHouseSlides,
} from "@/mocks/wrap/fixtures";

test("resolveViewerSlides handles 1 slide, all 10 slides, hidden, null-stat, and unknown types", () => {
  const full = createMockHouseSlides(MOCK_WRAP_HOUSES[0], 0);
  assert.equal(resolveViewerSlides(full).length, 10);

  const single = full.slice(0, 1);
  assert.equal(resolveViewerSlides(single).length, 1);

  const filtered = resolveViewerSlides(MOCK_MISSING_DATA_SNAPSHOT.slides);
  assert.deepEqual(
    filtered.map((s) => s.type),
    ["cover", "game_score", "closing"],
  );

  // Registry filtering skips unregistered slide types safely
  const withRegistry = resolveViewerSlides(full, {
    cover: () => null,
    closing: () => null,
  });
  assert.deepEqual(
    withRegistry.map((s) => s.type),
    ["cover", "closing"],
  );
});

test("shouldAutoAdvanceSlide stops on cover, staff_letter, closing, reducedMotion, pause, and locked envelope", () => {
  const slides = createMockHouseSlides(MOCK_WRAP_HOUSES[0], 0);
  const cover = slides[0];
  const badges = slides[2];
  const staffLetter = slides.find((s) => s.type === "staff_letter");
  const closing = slides.find((s) => s.type === "closing");

  assert.equal(
    shouldAutoAdvanceSlide(cover as never, {
      reducedMotion: false,
      isPaused: false,
      isNavigationLocked: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvanceSlide(staffLetter as never, {
      reducedMotion: false,
      isPaused: false,
      isNavigationLocked: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvanceSlide(closing as never, {
      reducedMotion: false,
      isPaused: false,
      isNavigationLocked: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvanceSlide(badges as never, {
      reducedMotion: false,
      isPaused: false,
      isNavigationLocked: false,
    }),
    true,
  );
  assert.equal(
    shouldAutoAdvanceSlide(badges as never, {
      reducedMotion: true,
      isPaused: false,
      isNavigationLocked: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvanceSlide(badges as never, {
      reducedMotion: false,
      isPaused: true,
      isNavigationLocked: false,
    }),
    false,
  );
  assert.equal(
    shouldAutoAdvanceSlide(badges as never, {
      reducedMotion: false,
      isPaused: false,
      isNavigationLocked: true,
    }),
    false,
  );
});

test("clampSlideIndex and computeProgressPercent stay within valid bounds", () => {
  assert.equal(clampSlideIndex(-3, 7), 0);
  assert.equal(clampSlideIndex(99, 7), 6);
  assert.equal(clampSlideIndex(0, 0), 0);

  assert.equal(computeProgressPercent(0, DEFAULT_SLIDE_DURATION_MS), 0);
  assert.equal(
    computeProgressPercent(
      DEFAULT_SLIDE_DURATION_MS / 2,
      DEFAULT_SLIDE_DURATION_MS,
    ),
    50,
  );
  assert.equal(
    computeProgressPercent(
      DEFAULT_SLIDE_DURATION_MS * 2,
      DEFAULT_SLIDE_DURATION_MS,
    ),
    100,
  );
});
