import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import {
  GET,
  isWasteSortingClosed,
} from "@/app/api/games/waste-sorting/attempts/route";

test("Waste Sorting closes when Day 3 ends in Asia/Bangkok", () => {
  const campStart = "2026-12-22";
  // Day 3 is 24 December; 23:59 Bangkok is 16:59 UTC.
  assert.equal(
    isWasteSortingClosed(campStart, new Date("2026-12-24T16:59:59Z")),
    false,
  );
  assert.equal(
    isWasteSortingClosed(campStart, new Date("2026-12-24T17:00:00Z")),
    true,
  );
  assert.equal(
    isWasteSortingClosed(campStart, new Date("2026-12-21T00:00:00Z")),
    false,
  );
  // Month boundaries use calendar arithmetic, not string math.
  assert.equal(
    isWasteSortingClosed("2026-12-30", new Date("2027-01-01T17:00:00Z")),
    true,
  );
});

test("Waste Sorting status reports closed from the camp start date", async (t) => {
  const databaseUrl = "https://waste-test.supabase.co";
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

  let campStart = "2099-01-01";
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.origin, databaseUrl);
    switch (url.pathname) {
      case "/rest/v1/camper_login_sessions":
        return Response.json([
          {
            expires_at: "2099-01-01T00:00:00Z",
            camper: { id: "camper", house_id: "house" },
            admin: null,
          },
        ]);
      case "/rest/v1/rpc/get_waste_sorting_attempt_status":
        return Response.json({ attempts_used: 1, remaining_attempts: 2 });
      case "/rest/v1/gear_config":
        assert.equal(url.searchParams.get("singleton"), "eq.true");
        return Response.json({ camp_start_date: campStart });
      default:
        assert.fail(`Unexpected database route: ${url.pathname}`);
    }
  });

  const request = () =>
    new NextRequest("https://camp.example/api/games/waste-sorting/attempts", {
      headers: { Cookie: `lg_passport_session=${"x".repeat(43)}` },
    });

  assert.deepEqual(await (await GET(request())).json(), {
    attemptsUsed: 1,
    remainingAttempts: 2,
    closed: false,
  });
  campStart = "2000-01-01";
  assert.deepEqual(await (await GET(request())).json(), {
    attemptsUsed: 1,
    remainingAttempts: 2,
    closed: true,
  });
});
