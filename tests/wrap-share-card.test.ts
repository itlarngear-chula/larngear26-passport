import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveViewerSlides,
  shouldAutoAdvanceSlide,
} from "@/components/wrap/viewer/viewer-logic";
import {
  buildShareCardSlide,
  pickRandomPhotos,
  shareCardFileName,
  toHousePictureKey,
  withShareCardSlide,
} from "@/lib/wrap/share-card";
import type { WrapShareCardSlide, WrapSlide } from "@/types/wrap";

const slides: Array<WrapSlide> = [
  { id: "cover", type: "cover" },
  { id: "intro", type: "camp_intro", days: 4, houseName: "บาซิล" },
  { id: "badges", type: "badges", count: 486 },
  {
    id: "my-passport",
    type: "my_passport",
    earnedCount: 6,
    totalCount: 18,
    stamps: [],
  },
  { id: "score", type: "game_score", points: 187890 },
  {
    id: "lb",
    type: "leaderboard",
    entries: [
      { houseId: "a", houseName: "บาบูน", points: 200000, themeKey: "house-2" },
      {
        houseId: "b",
        houseName: "บาซิล",
        points: 190000,
        isMine: true,
        themeKey: "house-1",
      },
      { houseId: "c", houseName: "บะหมี่", points: 1000, themeKey: "house-3" },
    ],
  },
  {
    id: "mem",
    type: "memories",
    photos: [
      { imageUrl: null, caption: "" },
      { imageUrl: "https://x.supabase.co/a.jpg", caption: "" },
    ],
  },
  { id: "msg", type: "house_messages", count: 128 },
  { id: "letter", type: "staff_letter", text: "", signoff: "" },
  { id: "closing", type: "closing" },
];

const house = { name: "บาซิล", themeKey: "house-1" };

test("share card collects every stat the camper saw", () => {
  const card = buildShareCardSlide(slides, house);
  assert.deepEqual(
    {
      houseName: card.houseName,
      houseThemeKey: card.houseThemeKey,
      days: card.days,
      badges: card.badges,
      passportEarned: card.passportEarned,
      passportTotal: card.passportTotal,
      letters: card.letters,
      gamePoints: card.gamePoints,
      rank: card.rank,
      rankTotal: card.rankTotal,
      rankPoints: card.rankPoints,
      photoUrls: card.photoUrls,
    },
    {
      houseName: "บาซิล",
      houseThemeKey: "house-1",
      days: 4,
      badges: 486,
      passportEarned: 6,
      passportTotal: 18,
      letters: 128,
      gamePoints: 187890,
      rank: 2,
      rankTotal: 3,
      rankPoints: 190000,
      photoUrls: ["https://x.supabase.co/a.jpg"],
    },
  );
});

test("share card leaves out slides Admin hid or that have no data", () => {
  const card = buildShareCardSlide(
    slides.map((slide) =>
      slide.type === "badges"
        ? { ...slide, hidden: true }
        : slide.type === "house_messages"
          ? { ...slide, count: null }
          : slide.type === "leaderboard"
            ? { ...slide, entries: [] }
            : slide,
    ),
    house,
  );
  assert.equal(card.badges, null);
  assert.equal(card.letters, null);
  assert.equal(card.rank, null);
  assert.equal(card.rankPoints, null);
  assert.equal(card.passportEarned, 6);
});

test("share card is the last slide, added once", () => {
  const once = withShareCardSlide(slides, house);
  const twice = withShareCardSlide(once, house);
  assert.equal(twice.at(-1)?.type, "share_card");
  assert.equal(twice.filter((slide) => slide.type === "share_card").length, 1);
  assert.equal(twice.at(-2)?.type, "closing");
  assert.deepEqual(withShareCardSlide([], house), []);
});

test("the viewer plays the share card and does not auto-advance it", () => {
  const viewer = resolveViewerSlides(withShareCardSlide(slides, house));
  const card = viewer.at(-1);
  assert.equal(card?.type, "share_card");
  assert.equal(
    shouldAutoAdvanceSlide(card as WrapShareCardSlide, {
      reducedMotion: false,
      isPaused: false,
      isNavigationLocked: false,
    }),
    false,
  );
});

test("house picture key accepts house-N keys and old house-name keys", () => {
  assert.equal(toHousePictureKey("house-5"), "house-5");
  assert.equal(toHousePictureKey("basil"), "house-1");
  assert.equal(toHousePictureKey("BASIL"), "house-1");
  assert.equal(toHousePictureKey("nope"), null);
  assert.equal(toHousePictureKey(null), null);
});

test("file name is safe on phones", () => {
  assert.equal(
    shareCardFileName("บาซิล", "stars"),
    "Larngear-Wrap-26-บาซิล-stars.png",
  );
  assert.equal(
    shareCardFileName('a/b: c?"', "scrapbook"),
    "Larngear-Wrap-26-abc-scrapbook.png",
  );
  assert.equal(shareCardFileName("", "stars"), "Larngear-Wrap-26-stars.png");
});

test("random photos are different uploads, at most the slots asked for", () => {
  const urls = ["a", "b", "c", "d", "e", "f"];
  let seed = 1;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let round = 0; round < 20; round += 1) {
    const picked = pickRandomPhotos(urls, 3, random);
    assert.equal(picked.length, 3);
    assert.equal(new Set(picked).size, 3);
    for (const url of picked) assert.ok(urls.includes(url));
  }
  assert.deepEqual(pickRandomPhotos(["a", "a"], 3), ["a"]);
  assert.deepEqual(pickRandomPhotos([], 3), []);
  assert.deepEqual(pickRandomPhotos(urls, 0), []);
});
