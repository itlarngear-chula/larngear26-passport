import assert from "node:assert/strict";
import test from "node:test";
import {
  buildMyPassportSlide,
  withMyPassportSlide,
} from "@/lib/wrap/my-passport";
import type { CamperBadgeItem } from "@/types/badges";
import type { WrapSlide } from "@/types/wrap";

function badge(number: number, earned: boolean): CamperBadgeItem {
  return {
    id: `booth-${number}`,
    number,
    name: `Booth ${number}`,
    abbreviation: `B${number}`,
    badgeImage: earned ? `/b${number}.png` : null,
    isActive: true,
    earned,
    earnedAt: earned ? "2026-12-22T03:00:00Z" : null,
  };
}

const houseSlides: Array<WrapSlide> = [
  { id: "cover", type: "cover" },
  { id: "camp-intro", type: "camp_intro", days: 4, houseName: "บาซิล" },
  { id: "badges", type: "badges", count: 56 },
  { id: "game-score", type: "game_score", points: 10 },
  { id: "closing", type: "closing" },
];

test("passport slide counts the camper's own stamps in booth order", () => {
  const slide = buildMyPassportSlide({
    earnedCount: 2,
    totalCount: 3,
    badges: [badge(3, true), badge(1, true), badge(2, false)],
  });
  assert.equal(slide?.type, "my_passport");
  assert.equal(slide?.earnedCount, 2);
  assert.equal(slide?.totalCount, 3);
  assert.deepEqual(
    slide?.stamps.map((stamp) => [stamp.abbreviation, stamp.earned]),
    [
      ["B1", true],
      ["B2", false],
      ["B3", true],
    ],
  );
  // No personal data beyond the stamps themselves.
  assert.deepEqual(Object.keys(slide?.stamps[0] ?? {}).sort(), [
    "abbreviation",
    "badgeImage",
    "earned",
    "id",
  ]);
});

test("zero stamps still shows the passport; no booths shows nothing", () => {
  const empty = buildMyPassportSlide({
    earnedCount: 0,
    totalCount: 2,
    badges: [badge(1, false), badge(2, false)],
  });
  assert.equal(empty?.earnedCount, 0);
  assert.equal(
    buildMyPassportSlide({ earnedCount: 0, totalCount: 0, badges: [] }),
    null,
  );
  assert.equal(buildMyPassportSlide(undefined), null);
});

test("passport goes after the house Badges slide, or the intro when that is hidden", () => {
  const passport = buildMyPassportSlide({
    earnedCount: 1,
    totalCount: 1,
    badges: [badge(1, true)],
  });
  const order = (slides: Array<WrapSlide>) => slides.map((slide) => slide.id);

  assert.deepEqual(order(withMyPassportSlide(houseSlides, passport)), [
    "cover",
    "camp-intro",
    "badges",
    "my-passport",
    "game-score",
    "closing",
  ]);

  const hiddenBadges = houseSlides.map((slide) =>
    slide.type === "badges" ? { ...slide, hidden: true } : slide,
  );
  assert.equal(
    order(withMyPassportSlide(hiddenBadges, passport)).indexOf("my-passport"),
    2,
  );
  const nullBadges = houseSlides.map((slide) =>
    slide.type === "badges" ? { ...slide, count: null } : slide,
  );
  assert.equal(
    order(withMyPassportSlide(nullBadges, passport)).indexOf("my-passport"),
    2,
  );

  assert.deepEqual(
    order(withMyPassportSlide(houseSlides, null)),
    order(houseSlides),
  );
  // A snapshot can never smuggle in its own passport slide.
  assert.deepEqual(
    order(
      withMyPassportSlide(
        [...houseSlides, { id: "x", type: "my_passport" }],
        null,
      ),
    ),
    order(houseSlides),
  );
});
