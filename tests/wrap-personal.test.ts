import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { POST as generate } from "@/app/api/admin/wrap/generate/route";
import { POST as publish } from "@/app/api/admin/wrap/snapshots/[id]/publish/route";
import { PATCH as patchSnapshot } from "@/app/api/admin/wrap/snapshots/[id]/route";
import {
  applyHouseEdits,
  buildCamperWrapSlides,
  sanitizeWrapPhotos,
  WRAP_MEMORY_PHOTO_COUNT,
  type WrapHouseFacts,
} from "@/lib/wrap/slides";
import type { WrapSlide } from "@/types/wrap";

const HOUSE_A = "00000000-0000-4000-8000-000000000001";
const HOUSE_B = "00000000-0000-4000-8000-000000000002";
const CAMPER_1 = "10000000-0000-4000-8000-000000000001";
const CAMPER_2 = "10000000-0000-4000-8000-000000000002";
const SNAPSHOT = "20000000-0000-4000-8000-000000000001";
const BOOTH_1 = "30000000-0000-4000-8000-000000000001";
const BOOTH_2 = "30000000-0000-4000-8000-000000000002";

const houses: Array<WrapHouseFacts> = [
  {
    id: HOUSE_A,
    name: "Baboon",
    miniGamePoints: 120,
    totalGear: 900,
    badgeCount: 9,
    messageCount: 4,
  },
  {
    id: HOUSE_B,
    name: "Basil",
    miniGamePoints: 300,
    totalGear: 700,
    badgeCount: 3,
    messageCount: 1,
  },
];
const booths = [
  { id: BOOTH_2, number: 2, abbreviation: "QA", badgeImage: null },
  { id: BOOTH_1, number: 1, abbreviation: "PM", badgeImage: "/b/pm.png" },
];

function slide<T extends WrapSlide["type"]>(slides: Array<WrapSlide>, type: T) {
  const found = slides.find((item) => item.type === type);
  assert.ok(found, `missing ${type}`);
  return found as Extract<WrapSlide, { type: T }>;
}

test("buildCamperWrapSlides mixes house totals with the camper's own stamps", () => {
  const slides = buildCamperWrapSlides({
    house: houses[0],
    houses,
    content: null,
    booths,
    earnedBoothIds: new Set([BOOTH_2]),
  });

  assert.equal(slides.length, 10);
  assert.equal(slide(slides, "badges").count, 9);
  assert.equal(slide(slides, "game_score").points, 120);
  assert.equal(slide(slides, "house_messages").count, 4);
  assert.deepEqual(
    slide(slides, "passport").stamps.map((stamp) => [
      stamp.label,
      stamp.earned,
    ]),
    [
      ["PM", false],
      ["QA", true],
    ],
  );
  // The leaderboard ranks houses by total gear, not mini-game points.
  assert.deepEqual(
    slide(slides, "leaderboard").entries.map((entry) => entry.points),
    [900, 700],
  );
  const mine = slide(slides, "leaderboard").entries.filter((e) => e.isMine);
  assert.deepEqual(
    mine.map((entry) => entry.houseId),
    [HOUSE_A],
  );
  assert.equal(slide(slides, "staff_letter").signoff, "— จากพี่ ๆ บ้านBaboon");
  assert.deepEqual(slide(slides, "memories").photos, []);
});

test("applyHouseEdits copies house fields and keeps personal stamps", () => {
  const input = { house: houses[0], houses, content: null, booths };
  const camper = buildCamperWrapSlides({
    ...input,
    earnedBoothIds: new Set([BOOTH_1]),
  });
  const edited = buildCamperWrapSlides({
    ...input,
    earnedBoothIds: new Set(),
  }).map((item): WrapSlide =>
    item.type === "badges"
      ? { ...item, headline: "Edited", hidden: true }
      : item.type === "passport"
        ? { ...item, title: "Stamps", stamps: [] }
        : item,
  );

  const merged = applyHouseEdits(camper, edited);
  assert.equal(slide(merged, "badges").headline, "Edited");
  assert.equal(slide(merged, "badges").hidden, true);
  assert.equal(slide(merged, "passport").title, "Stamps");
  assert.equal(slide(merged, "passport").stamps.length, 2);
  assert.equal(slide(merged, "passport").stamps[0].earned, true);

  const unhidden = applyHouseEdits(merged, camper);
  assert.equal(slide(unhidden, "badges").hidden, undefined);
});

test("Admin Wrap generates one draft per active camper", async (t) => {
  const databaseUrl = "https://wrap-admin-test.supabase.co";
  const previous = [
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ];
  process.env.SUPABASE_URL = databaseUrl;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  t.after(() => {
    process.env.SUPABASE_URL = previous[0];
    process.env.SUPABASE_SERVICE_ROLE_KEY = previous[1];
    if (previous[0] === undefined) delete process.env.SUPABASE_URL;
    if (previous[1] === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  let role = "super_admin";
  let createdRows: Array<{ camper_id: string; slides: Array<WrapSlide> }> = [];
  const rpcCalls: Array<string> = [];

  t.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      assert.equal(url.origin, databaseUrl);
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      switch (url.pathname) {
        case "/rest/v1/camper_login_sessions":
          return Response.json([
            {
              expires_at: "2099-01-01T00:00:00Z",
              camper: null,
              admin: { id: "40000000-0000-4000-8000-000000000001", role },
            },
          ]);
        case "/rest/v1/rpc/wrap_house_facts":
          return Response.json(
            houses.map((house) => ({
              house_id: house.id,
              house_name: house.name,
              mini_game_points: String(house.miniGamePoints),
              total_gear: String(house.totalGear),
              badge_count: house.badgeCount,
              message_count: house.messageCount,
            })),
          );
        case "/rest/v1/wrap_house_content":
          return Response.json([
            {
              house_id: HOUSE_A,
              letter_text: "สวัสดีน้อง ๆ",
              letter_signoff: "— พี่ ๆ",
              photos: [{ caption: "วันแรก", imageUrl: null }, { caption: "" }],
            },
          ]);
        case "/rest/v1/badge_booths_public":
          assert.equal(url.searchParams.get("is_active"), "eq.true");
          return Response.json(
            booths.map((booth) => ({
              id: booth.id,
              number: booth.number,
              abbreviation: booth.abbreviation,
              badge_image: booth.badgeImage,
            })),
          );
        case "/rest/v1/rpc/wrap_house_camper_booths":
          assert.equal(body.p_house_id, HOUSE_A);
          return Response.json([
            { camper_id: CAMPER_1, booth_ids: [BOOTH_1, BOOTH_2] },
            { camper_id: CAMPER_2, booth_ids: [] },
          ]);
        case "/rest/v1/rpc/create_wrap_drafts":
          rpcCalls.push("create");
          assert.equal(body.p_house_id, HOUSE_A);
          createdRows = body.p_rows;
          return Response.json(3);
        case "/rest/v1/rpc/publish_wrap_version":
          rpcCalls.push("publish");
          assert.deepEqual(body, {
            p_house_id: HOUSE_A,
            p_version: 3,
            p_admin_id: "40000000-0000-4000-8000-000000000001",
          });
          return Response.json(2);
        case "/rest/v1/wrap_snapshots": {
          const status =
            url.searchParams.get("status")?.replace("eq.", "") ?? "draft";
          return Response.json([
            {
              id: SNAPSHOT,
              house_id: HOUSE_A,
              camper_id: CAMPER_1,
              version: 3,
              status,
              generated_at: "2026-12-20T09:00:00Z",
              updated_at: "2026-12-20T09:00:00Z",
              published_at:
                status === "published" ? "2026-12-20T10:00:00Z" : null,
              published_by: null,
              slides: createdRows[0]?.slides ?? [],
            },
          ]);
        }
        default:
          assert.fail(`Unexpected database route: ${url.pathname}`);
      }
    },
  );

  function request(
    path: string,
    method: string,
    body?: unknown,
    origin = "https://camp.example",
  ) {
    return new NextRequest(`https://camp.example/api/admin/wrap${path}`, {
      method,
      headers: { Cookie: `lg_passport_session=${"x".repeat(43)}`, origin },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  const params = { params: Promise.resolve({ id: SNAPSHOT }) };

  const crossSite = await generate(
    request("/generate", "POST", {}, "https://evil.example"),
  );
  assert.equal(crossSite.status, 403);

  const response = await generate(
    request("/generate", "POST", { houseId: HOUSE_A }),
  );
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("cache-control")?.includes("no-store"),
    true,
  );
  const { snapshots } = await response.json();
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0].version, 3);

  assert.deepEqual(
    createdRows.map((row) => row.camper_id),
    [CAMPER_1, CAMPER_2],
  );
  const earned = createdRows.map(
    (row) =>
      slide(row.slides, "passport").stamps.filter((stamp) => stamp.earned)
        .length,
  );
  assert.deepEqual(earned, [2, 0]);
  const letter = slide(createdRows[0].slides, "staff_letter");
  assert.equal(letter.text, "สวัสดีน้อง ๆ");
  assert.equal(slide(createdRows[0].slides, "memories").photos.length, 1);
  assert.equal(slide(createdRows[1].slides, "leaderboard").entries.length, 2);

  const invalid = await patchSnapshot(
    request(`/snapshots/${SNAPSHOT}`, "PATCH", {
      slides: [{ id: "badges", type: "badges", count: -1, headline: 5 }],
    }),
    params,
  );
  assert.equal(invalid.status, 400);
  const invalidBody = await invalid.json();
  assert.equal(invalidBody.error.code, "VALIDATION_ERROR");
  assert.ok(invalidBody.error.details["badges.count"]);
  assert.ok(invalidBody.error.details["badges.headline"]);

  role = "staff";
  assert.equal(
    (await publish(request(`/snapshots/${SNAPSHOT}/publish`, "POST"), params))
      .status,
    403,
  );
  role = "super_admin";
  const published = await publish(
    request(`/snapshots/${SNAPSHOT}/publish`, "POST"),
    params,
  );
  assert.equal(published.status, 200);
  assert.equal((await published.json()).status, "published");
  assert.deepEqual(rpcCalls, ["create", "publish"]);
});

test("sanitizeWrapPhotos keeps up to six captioned photos", () => {
  const photos = Array.from({ length: 8 }, (_, index) => ({
    caption: `รูป ${index + 1}`,
    imageUrl: index % 2 ? `/p/${index}.jpg` : "",
  }));
  const kept = sanitizeWrapPhotos([{ caption: "  " }, ...photos]);
  assert.equal(kept.length, WRAP_MEMORY_PHOTO_COUNT);
  assert.equal(kept[0].caption, "รูป 1");
  assert.equal(kept[0].imageUrl, null);
  assert.equal(kept[1].imageUrl, "/p/1.jpg");
});
