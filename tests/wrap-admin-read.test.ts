import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { GET as getHouseWrap } from "@/app/api/admin/wrap/[houseId]/route";
import { GET as listWrap } from "@/app/api/admin/wrap/route";

test("Admin Wrap reads require an Admin and return the current house snapshots", async (t) => {
  const databaseUrl = "https://wrap-test.supabase.co";
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = databaseUrl;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  t.after(() => {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  });

  const houseId = "00000000-0000-4000-8000-000000000001";
  const emptyHouseId = "00000000-0000-4000-8000-000000000002";
  const missingHouseId = "00000000-0000-4000-8000-000000000003";
  const timestamp = "2026-12-18T09:00:00Z";
  const houses = [
    { id: houseId, name: "Basil", color: null, theme_key: "basil" },
    { id: emptyHouseId, name: "Bazooka", color: null, theme_key: "bazooka" },
  ];
  const slides = [{ id: "game-score", type: "game_score", points: 0 }];
  const snapshots = [
    { id: "previous-draft", status: "draft", version: 2 },
    { id: "latest-draft", status: "draft", version: 3 },
    { id: "published", status: "published", version: 1 },
  ].map((row) => ({
    ...row,
    house_id: houseId,
    slides,
    generated_at: timestamp,
    updated_at: timestamp,
    published_at: row.status === "published" ? timestamp : null,
    published_by: row.status === "published" ? "test-admin" : null,
  }));

  let role: "camper" | "staff" | "super_admin" = "camper";
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.origin, databaseUrl);
    switch (url.pathname) {
      case "/rest/v1/camper_login_sessions":
        return Response.json([
          {
            expires_at: "2099-01-01T00:00:00Z",
            admin: role === "camper" ? null : { id: "test-admin", role },
            camper: role === "camper" ? { id: "test-camper" } : null,
          },
        ]);
      case "/rest/v1/wrap_settings":
        return Response.json({ is_open: false, opens_at: timestamp });
      case "/rest/v1/houses": {
        const id = url.searchParams.get("id");
        return Response.json(
          id ? houses.filter((row) => id === `eq.${row.id}`) : houses,
        );
      }
      case "/rest/v1/rpc/read_wrap_house_stats":
        return Response.json([
          {
            house_id: houseId,
            house_name: "Basil",
            message_count: 100,
            camp_days: 4,
          },
          {
            house_id: emptyHouseId,
            house_name: "Other",
            message_count: 36,
            camp_days: 4,
          },
        ]);
      case "/rest/v1/badge_house_totals":
        return Response.json([{ house_id: houseId, unique_scans: 664 }]);
      case "/rest/v1/gear_leaderboard":
        return Response.json([
          {
            house_id: houseId,
            house_name: "Basil",
            theme_key: "house-1",
            gear: 208600,
            rank: 1,
            reached_at: "2026-12-20T00:00:00Z",
          },
        ]);
      case "/rest/v1/wrap_snapshots": {
        const house = url.searchParams.get("house_id");
        const status = url.searchParams.get("status");
        const rows = snapshots.filter(
          (row) =>
            (!house || house === `eq.${row.house_id}`) &&
            status === `eq.${row.status}`,
        );
        if (url.searchParams.get("limit") === "1") {
          assert.equal(url.searchParams.get("order"), "version.desc");
          return Response.json(
            rows.sort((a, b) => b.version - a.version).slice(0, 1),
          );
        }
        return Response.json(rows);
      }
      default:
        assert.fail(`Unexpected database route: ${url.pathname}`);
    }
  });

  const request = (path = "", authenticated = true) =>
    new NextRequest(`https://camp.example/api/admin/wrap${path}`, {
      headers: authenticated
        ? { Cookie: `lg_passport_session=${"x".repeat(43)}` }
        : {},
    });
  const detail = (id: string) =>
    getHouseWrap(request(`/${id}`), {
      params: Promise.resolve({ houseId: id }),
    });

  assert.equal((await listWrap(request("", false))).status, 401);
  assert.equal((await listWrap(request())).status, 403);
  assert.equal((await detail(houseId)).status, 403);

  role = "staff";
  const listResponse = await listWrap(request());
  assert.equal(listResponse.status, 200);
  assert.equal(listResponse.headers.get("cache-control"), "no-store");
  const list = await listResponse.json();
  assert.deepEqual(list.settings, { isOpen: false, opensAt: timestamp });
  assert.equal(list.houses[0].draftSnapshot.id, "latest-draft");
  assert.equal(list.houses[0].publishedSnapshot.id, "published");
  assert.equal(list.houses[0].draftSnapshot.slides, undefined);
  assert.equal(list.houses[1].draftSnapshot, null);

  role = "super_admin";
  assert.equal((await detail("invalid-id")).status, 400);
  assert.equal((await detail(missingHouseId)).status, 404);
  const houseWrap = await (await detail(houseId)).json();
  assert.equal(houseWrap.house.themeKey, "basil");
  assert.equal(houseWrap.draft.version, 3);
  // Saved slides stay as they are; the live numbers come beside them.
  assert.deepEqual(houseWrap.draft.slides, slides);
  assert.equal(houseWrap.numbers.points, 208600);
  assert.equal(houseWrap.numbers.messages, 136);
  assert.equal(houseWrap.numbers.badges, 664);
  assert.equal(houseWrap.published.publishedBy, "test-admin");
  const empty = await (await detail(emptyHouseId)).json();
  assert.equal(empty.draft, null);
  assert.equal(empty.published, null);
});
