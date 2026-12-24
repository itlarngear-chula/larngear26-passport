import assert from "node:assert/strict";
import test from "node:test";
import { applyWrapNumbers, isAutoWrapSlide } from "@/lib/wrap/numbers";
import type { WrapNumbers, WrapSlide } from "@/types/wrap";

const numbers: WrapNumbers = {
  days: 4,
  badges: 664,
  points: 208600,
  messages: 136,
  leaderboard: [{ houseId: "a", houseName: "A", points: 208600, isMine: true }],
};

const slides: Array<WrapSlide> = [
  { id: "cover", type: "cover" },
  { id: "camp", type: "camp_intro", days: 3, houseName: "A" },
  { id: "badges", type: "badges", count: 662, hidden: true },
  {
    id: "score",
    type: "game_score",
    points: 1,
    overriddenFields: ["points"],
  },
  { id: "board", type: "leaderboard", entries: [] },
  { id: "letters", type: "house_messages", count: null },
  { id: "staff", type: "staff_letter", text: "t", signoff: "s" },
];

test("Latest numbers replace saved and typed ones and keep the rest", () => {
  const before = structuredClone(slides);
  const [cover, camp, badges, score, board, letters, staff] = applyWrapNumbers(
    slides,
    numbers,
  );
  assert.deepEqual(cover, slides[0]);
  assert.equal((camp as { days: number }).days, 4);
  assert.deepEqual(badges, {
    id: "badges",
    type: "badges",
    count: 664,
    hidden: true,
  });
  assert.equal((score as { points: number }).points, 208600);
  assert.deepEqual(
    (board as { entries: unknown }).entries,
    numbers.leaderboard,
  );
  assert.equal((letters as { count: number }).count, 136);
  assert.deepEqual(staff, slides[6]);
  // The saved slides are what the Admin saves, so they must not change.
  assert.deepEqual(slides, before);
});

test("Numbers that cannot be read keep the saved ones", () => {
  assert.deepEqual(applyWrapNumbers(slides, null), slides);
  const kept = applyWrapNumbers(slides, {
    ...numbers,
    days: null,
    badges: null,
  });
  assert.equal((kept[1] as { days: number }).days, 3);
  assert.equal((kept[2] as { count: number }).count, 662);
});

test("Only the number slides are automatic", () => {
  assert.deepEqual(
    slides.filter(isAutoWrapSlide).map((slide) => slide.type),
    ["camp_intro", "badges", "game_score", "leaderboard", "house_messages"],
  );
});
