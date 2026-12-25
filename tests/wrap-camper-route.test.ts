import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/wrap/me/route";

test("Camper Wrap enforces session and publication state, including after a cache hit", async (t) => {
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
  const otherHouseId = "00000000-0000-4000-8000-000000000002";
  const timestamp = "2026-12-17T09:00:00Z";
  let sessionHouse: string | null = houseId;
  let admin = false;
  let expiresAt = "2099-01-01T00:00:00Z";
  let opensAt: string | null = null;
  let isOpen = false;
  let published = false;
  let slideReads = 0;
  let publicationReads = 0;
  let numbersDown = true;

  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.origin, databaseUrl);
    switch (url.pathname) {
      case "/rest/v1/camper_login_sessions":
        return Response.json([
          {
            expires_at: expiresAt,
            camper: admin ? null : { id: "camper", house_id: sessionHouse },
            admin: admin ? { id: "staff", role: "staff" } : null,
          },
        ]);
      case "/rest/v1/wrap_settings":
        return Response.json({ is_open: isOpen, opens_at: opensAt });
      case "/rest/v1/houses":
        assert.equal(url.searchParams.get("id"), `eq.${houseId}`);
        return Response.json({
          id: houseId,
          name: "Baboon",
          color: null,
          theme_key: "baboon",
        });
      case "/rest/v1/rpc/read_wrap_house_stats":
        return numbersDown
          ? Response.json({ code: "57014" }, { status: 500 })
          : Response.json([
              {
                house_id: houseId,
                house_name: "Basil",
                message_count: 100,
                camp_days: 4,
              },
              {
                house_id: otherHouseId,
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
      case "/rest/v1/wrap_snapshots":
        publicationReads += 1;
        assert.equal(url.searchParams.get("house_id"), `eq.${houseId}`);
        assert.equal(url.searchParams.get("status"), "eq.published");
        if (!published) return Response.json([]);
        if (url.searchParams.get("select") === "slides") {
          slideReads += 1;
          assert.equal(url.searchParams.get("id"), "eq.snapshot");
          assert.equal(url.searchParams.get("updated_at"), `eq.${timestamp}`);
          return Response.json([
            {
              slides: [
                { id: "score", type: "game_score", points: 0 },
                { id: "letters", type: "house_messages", count: 119 },
              ],
            },
          ]);
        }
        return Response.json([
          {
            id: "snapshot",
            version: 2,
            generated_at: timestamp,
            updated_at: timestamp,
            published_at: timestamp,
          },
        ]);
      default:
        assert.fail(`Unexpected database route: ${url.pathname}`);
    }
  });

  function request(authenticated = true) {
    return new NextRequest(
      `https://camp.example/api/wrap/me?houseId=${otherHouseId}`,
      {
        headers: authenticated
          ? { Cookie: `lg_passport_session=${"x".repeat(43)}` }
          : {},
      },
    );
  }

  assert.equal((await GET(request(false))).status, 401);
  admin = true;
  assert.equal((await GET(request())).status, 403);
  admin = false;
  expiresAt = timestamp;
  assert.equal((await GET(request())).status, 401);
  expiresAt = "2099-01-01T00:00:00Z";

  const closed = await (await GET(request())).json();
  assert.equal(closed.status, "not_open");
  assert.equal(closed.house.id, houseId);
  assert.equal(closed.house.themeKey, "baboon");
  assert.equal(closed.snapshot, null);

  sessionHouse = null;
  const closedWithoutHouse = await (await GET(request())).json();
  assert.equal(closedWithoutHouse.status, "not_open");
  assert.equal(closedWithoutHouse.house, null);
  sessionHouse = houseId;
  isOpen = true;
  opensAt = "2099-01-01T00:00:00Z";
  const scheduled = await (await GET(request())).json();
  assert.equal(scheduled.status, "not_open");
  assert.equal(scheduled.opensAt, opensAt);
  assert.equal(scheduled.house.themeKey, "baboon");
  assert.equal(scheduled.snapshot, null);
  assert.equal(publicationReads, 0);
  opensAt = timestamp;
  sessionHouse = null;
  assert.equal((await (await GET(request())).json()).status, "no_house");
  sessionHouse = houseId;
  assert.equal((await (await GET(request())).json()).status, "not_published");

  published = true;
  const response = await GET(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const ready = await response.json();
  assert.equal(ready.status, "ready");
  assert.equal(ready.house.themeKey, "baboon");
  assert.equal(ready.snapshot.houseId, houseId);
  // The numbers cannot be read: the Wrap still opens with the saved ones.
  assert.equal(ready.snapshot.slides[0].points, 0);
  assert.equal(ready.snapshot.slides[1].count, 119);

  // Later the latest numbers replace the saved ones, without republishing.
  numbersDown = false;
  const live = await (await GET(request())).json();
  assert.equal(live.status, "ready");
  assert.equal(live.snapshot.slides[0].points, 208600);
  assert.equal(live.snapshot.slides[1].count, 136);
  assert.equal(slideReads, 1);

  published = false;
  const archived = await (await GET(request())).json();
  assert.equal(archived.status, "not_published");
  assert.equal(archived.snapshot, null);
});
