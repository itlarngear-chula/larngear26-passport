import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ADMIN_WRAP_LIMITS } from "@/components/wrap/admin/wrap-admin-validation";
import { buildWrapDraftSlides, generateWrapDrafts } from "@/lib/wrap/generate";
import { buildWrapLeaderboard } from "@/lib/wrap/live-numbers";
import { isKnownWrapSlide, type WrapSlide } from "@/types/wrap";

test("Wrap generation preserves zero and uses configured camp duration", () => {
  const stats = {
    house_name: "Basil",
    game_points: null,
    message_count: 0,
    camp_days: null,
    badgeCount: null,
  };
  const slides = buildWrapDraftSlides(stats);
  assert.equal(slides.length, 9);
  // No Gear totals passed: the leaderboard is empty, which hides the slide.
  assert.deepEqual(
    slides.find((slide) => slide.type === "leaderboard"),
    {
      id: "leaderboard",
      type: "leaderboard",
      title: "Leaderboard",
      entries: [],
    },
  );
  assert.deepEqual(
    slides.find((slide) => slide.type === "memories"),
    { id: "memories", type: "memories", photos: [] },
  );
  assert.equal(
    slides.find((slide) => slide.type === "staff_letter")?.videoUrl,
    null,
  );
  assert.equal(
    slides.find((slide) => slide.type === "game_score")?.points,
    null,
  );
  assert.equal(
    slides.filter(isKnownWrapSlide).find((slide) => slide.type === "badges")
      ?.count,
    null,
  );
  assert.equal(
    slides.find((slide) => slide.type === "house_messages")?.count,
    0,
  );
  assert.equal(
    buildWrapDraftSlides({ ...stats, game_points: 0 }).find(
      (slide) => slide.type === "game_score",
    )?.points,
    0,
  );
  assert.equal(
    buildWrapDraftSlides({ ...stats, game_points: 27 }).find(
      (slide) => slide.type === "game_score",
    )?.points,
    27,
  );
  assert.equal(slides.find((slide) => slide.type === "camp_intro")?.days, 4);
  assert.equal(
    buildWrapDraftSlides({ ...stats, camp_days: 3 }).find(
      (slide) => slide.type === "camp_intro",
    )?.days,
    3,
  );
  assert.throws(() => buildWrapDraftSlides({ ...stats, badgeCount: -1 }));
});

test("Wrap generation uses the Figma staff letter copy and Linear signoff", () => {
  const letter = buildWrapDraftSlides({
    house_name: "บาซิล",
    game_points: 1,
    message_count: 1,
    camp_days: 4,
    badgeCount: 1,
  }).find((slide) => slide.type === "staff_letter");
  assert.equal(letter?.signoff, "— จากพี่ ๆ บ้านบาซิล");
  assert.match(letter?.text ?? "", /^“ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม/);
  assert.ok((letter?.text.length ?? 0) <= ADMIN_WRAP_LIMITS.staffLetterTextMax);
});

test("Wrap generation reads badge totals for the target houses and preserves zero", async () => {
  const rows = ["house-a", "house-b"].map((house_id) => ({
    house_id,
    house_name: house_id,
    game_points: 25,
    message_count: house_id === "house-a" ? 3 : 5,
    camp_days: null,
  }));
  let badgeError: string | null = null;
  let gearError = false;
  let saves = 0;
  const database = createClient("https://wrap-test.supabase.co", "test-key", {
    auth: { persistSession: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        switch (url.pathname) {
          case "/rest/v1/rpc/read_wrap_house_stats":
            return Response.json(rows);
          case "/rest/v1/badge_house_totals":
            assert.equal(
              url.searchParams.get("select"),
              "house_id,unique_scans",
            );
            return badgeError
              ? Response.json(
                  { code: badgeError, message: "Badge lookup failed" },
                  {
                    status: badgeError === "PGRST205" ? 404 : 403,
                  },
                )
              : Response.json([
                  { house_id: "house-b", unique_scans: 0 },
                  { house_id: "house-a", unique_scans: 3 },
                ]);
          case "/rest/v1/gear_leaderboard":
            return gearError
              ? Response.json({ code: "42501" }, { status: 403 })
              : Response.json([
                  {
                    house_id: "house-b",
                    house_name: "B",
                    theme_key: "house-2",
                    gear: 187890,
                    rank: 1,
                    reached_at: "2026-12-20T00:00:00Z",
                  },
                  {
                    house_id: "house-a",
                    house_name: "A",
                    theme_key: null,
                    gear: 159800,
                    rank: 2,
                    reached_at: "2026-12-20T00:00:00Z",
                  },
                ]);
          case "/rest/v1/rpc/generate_admin_wrap_drafts": {
            saves += 1;
            assert.equal(JSON.parse(String(init?.body)).p_admin_id, "admin");
            const { p_drafts } = JSON.parse(String(init?.body)) as {
              p_drafts: Array<{ house_id: string; slides: Array<WrapSlide> }>;
            };
            return Response.json(
              p_drafts.map((draft) => ({
                ...draft,
                id: draft.house_id,
                version: 1,
                status: "draft",
              })),
            );
          }
          default:
            assert.fail(`Unexpected database route: ${url.pathname}`);
        }
      },
    },
  });

  const counts = async () =>
    (await generateWrapDrafts(null, "admin", database)).map(
      ({ slides }) =>
        slides.filter(isKnownWrapSlide).find((slide) => slide.type === "badges")
          ?.count,
    );

  assert.deepEqual(await counts(), [3, 0]);

  // Each house gets the full leaderboard with its own house marked.
  const boards = (await generateWrapDrafts(null, "admin", database)).map(
    ({ slides }) =>
      slides
        .filter(isKnownWrapSlide)
        .find((slide) => slide.type === "leaderboard")?.entries,
  );
  assert.deepEqual(
    boards.map((entries) => entries?.map((entry) => entry.houseId)),
    [
      ["house-b", "house-a"],
      ["house-b", "house-a"],
    ],
  );
  assert.deepEqual(
    boards.map((entries) => entries?.find((entry) => entry.isMine)?.houseId),
    ["house-a", "house-b"],
  );
  assert.deepEqual(
    boards[0]?.map((entry) => entry.themeKey),
    ["house-2", null],
  );

  // The score is the house's Gear on the leaderboard, and every house shows
  // the letters of the whole camp. One house can be generated on its own.
  const [houseB, ...others] = await generateWrapDrafts(
    "house-b",
    "admin",
    database,
  );
  assert.equal(others.length, 0);
  assert.equal(houseB?.houseId, "house-b");
  const slidesB = houseB?.slides.filter(isKnownWrapSlide) ?? [];
  assert.equal(
    slidesB.find((slide) => slide.type === "game_score")?.points,
    187890,
  );
  assert.equal(
    slidesB.find((slide) => slide.type === "house_messages")?.count,
    8,
  );
  assert.deepEqual(await generateWrapDrafts("missing", "admin", database), []);

  gearError = true;
  await assert.rejects(counts(), /Could not read Wrap Gear balances/);
  gearError = false;
  badgeError = "PGRST205";
  assert.deepEqual(await counts(), [null, null]);
  badgeError = "42501";
  await assert.rejects(counts(), /Could not read Wrap badge totals/);
  assert.equal(saves, 4);
});

test("Wrap leaderboard keeps the database order and reads bigint strings", () => {
  assert.deepEqual(
    buildWrapLeaderboard(
      [
        {
          house_id: "a",
          house_name: "บาบูน",
          theme_key: "house-8",
          gear: "192450",
        },
        {
          house_id: "b",
          house_name: "บาซิล",
          theme_key: null,
          gear: 187890,
        },
      ],
      "b",
    ),
    [
      {
        houseId: "a",
        houseName: "บาบูน",
        themeKey: "house-8",
        points: 192450,
        isMine: false,
      },
      // A house without a theme key falls back to the sparkle avatar.
      {
        houseId: "b",
        houseName: "บาซิล",
        themeKey: null,
        points: 187890,
        isMine: true,
      },
    ],
  );
});
