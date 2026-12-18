import assert from "node:assert/strict";
import test from "node:test";
import { buildWrapDraftSlides } from "@/lib/wrap/generate";

test("Wrap generation preserves zero and omits partial game totals", () => {
  const stats = {
    house_id: "house",
    house_name: "Basil",
    waste_sorting_points: 20,
    message_count: 0,
    badgeCount: null,
    wordlePoints: null,
  };
  const slides = buildWrapDraftSlides(stats);
  assert.equal(slides.length, 7);
  assert.equal(
    slides.find((slide) => slide.type === "game_score")?.points,
    null,
  );
  assert.equal(slides.find((slide) => slide.type === "badges")?.count, null);
  assert.equal(
    slides.find((slide) => slide.type === "house_messages")?.count,
    0,
  );
  assert.equal(
    buildWrapDraftSlides({ ...stats, wordlePoints: 0 }).find(
      (slide) => slide.type === "game_score",
    )?.points,
    20,
  );
  assert.equal(
    buildWrapDraftSlides({ ...stats, wordlePoints: 7 }).find(
      (slide) => slide.type === "game_score",
    )?.points,
    27,
  );
  assert.throws(() => buildWrapDraftSlides({ ...stats, badgeCount: -1 }));
});
