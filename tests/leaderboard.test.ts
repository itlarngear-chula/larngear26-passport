import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { NextRequest } from "next/server";

// Rows are returned as the view would: rank asc, then house name asc.
const boardRows = [
  {
    house_id: "house-1",
    house_name: "บาซิล",
    theme_key: "house-1",
    gear: 12305,
    rank: 1,
    // Extra columns a select must never surface (verified below).
    member_count: 42,
  },
  {
    house_id: "house-2",
    house_name: "บาบูน",
    theme_key: null,
    gear: 12305,
    rank: 1,
    member_count: 40,
  },
  {
    house_id: "house-3",
    house_name: "บาหมี่",
    theme_key: "house-3",
    gear: 0,
    rank: 3,
    member_count: 39,
  },
];

let viewer: "camper" | "admin" | "missing" | "expired" = "missing";
let ownHouseId: string | null = "house-1";
let boardError = false;
let boardReads = 0;
const boardOrders: Array<[string, Record<string, unknown>]> = [];

mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: (table: string) => {
        if (table === "gear_leaderboard") {
          return {
            select: () => {
              boardReads++;
              const query = {
                order(column: string, options: Record<string, unknown>) {
                  boardOrders.push([column, options]);
                  return query;
                },
                then(resolve: (value: unknown) => void) {
                  resolve(
                    boardError
                      ? { data: null, error: { message: "boom" } }
                      : { data: boardRows, error: null },
                  );
                },
              };
              return query;
            },
          };
        }
        assert.equal(table, "camper_login_sessions");
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => {
                if (viewer === "missing") return { data: null, error: null };
                const expiresAt =
                  viewer === "expired"
                    ? new Date(Date.now() - 1000).toISOString()
                    : new Date(Date.now() + 60_000).toISOString();
                return {
                  data: {
                    expires_at: expiresAt,
                    camper:
                      viewer === "camper"
                        ? {
                            id: "camper-1",
                            lg_id: "LG-001",
                            first_name: null,
                            last_name: null,
                            nickname: null,
                            house_id: ownHouseId,
                            deactivated_at: null,
                          }
                        : null,
                    admin:
                      viewer === "admin"
                        ? { id: "admin-1", role: "staff" }
                        : null,
                  },
                  error: null,
                };
              },
            }),
          }),
        };
      },
    }),
  },
});

process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

const { GET } = await import("../src/app/api/leaderboard/route.ts");
const { fetchLeaderboard, mapLeaderboardRow } =
  await import("../src/lib/leaderboard/read.ts");

const cookie = `lg_passport_session=${"a".repeat(43)}`;
const request = (signedIn = true) =>
  new NextRequest("http://localhost/api/leaderboard", {
    headers: signedIn ? { cookie } : undefined,
  });

const expectedHouses = [
  {
    rank: 1,
    houseId: "house-1",
    houseName: "บาซิล",
    themeKey: "house-1",
    gear: 12305,
  },
  {
    rank: 1,
    houseId: "house-2",
    houseName: "บาบูน",
    themeKey: null,
    gear: 12305,
  },
  {
    rank: 3,
    houseId: "house-3",
    houseName: "บาหมี่",
    themeKey: "house-3",
    gear: 0,
  },
];

test("mapLeaderboardRow projects only the contract fields", () => {
  assert.deepEqual(mapLeaderboardRow(boardRows[1] as never), expectedHouses[1]);
});

test("fetchLeaderboard orders by rank, then who got there first, then name, and throws on a DB error", async () => {
  const seen: { table?: string; select?: string; orders: typeof boardOrders } =
    { orders: [] };
  const fakeDb = {
    from(table: string) {
      seen.table = table;
      return {
        select(columns: string) {
          seen.select = columns;
          const query = {
            order(column: string, options: Record<string, unknown>) {
              seen.orders.push([column, options]);
              return query;
            },
            then(resolve: (value: unknown) => void) {
              resolve({ data: boardRows, error: null });
            },
          };
          return query;
        },
      };
    },
  };

  const houses = await fetchLeaderboard(fakeDb as never);
  assert.equal(seen.table, "gear_leaderboard");
  assert.equal(seen.select, "house_id,house_name,theme_key,gear,rank");
  assert.deepEqual(seen.orders, [
    ["rank", { ascending: true }],
    ["reached_at", { ascending: true }],
    ["house_name", { ascending: true }],
  ]);
  assert.deepEqual(houses, expectedHouses);
  for (const house of houses) {
    assert.deepEqual(Object.keys(house).sort(), [
      "gear",
      "houseId",
      "houseName",
      "rank",
      "themeKey",
    ]);
  }

  const failingDb = {
    from: () => ({
      select: () => ({
        order: () => ({
          order: () => ({
            order: async () => ({ data: null, error: { message: "boom" } }),
          }),
        }),
      }),
    }),
  };
  await assert.rejects(
    fetchLeaderboard(failingDb as never),
    /Could not load leaderboard/,
  );
});

test("GET /api/leaderboard rejects missing, expired and admin sessions", async () => {
  viewer = "missing";
  assert.equal((await GET(request(false))).status, 401);

  viewer = "expired";
  const expired = await GET(request());
  assert.equal(expired.status, 401);
  assert.deepEqual(await expired.json(), {
    error: { code: "SESSION_EXPIRED" },
  });

  viewer = "admin";
  assert.equal((await GET(request())).status, 403);
});

test("GET /api/leaderboard returns 500 when the ranking cannot be read", async () => {
  viewer = "camper";
  boardError = true;
  const response = await GET(request());
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: { code: "INTERNAL_ERROR" },
  });
  boardError = false;
});

test("GET /api/leaderboard serves one cached ranking and the session house", async () => {
  viewer = "camper";
  ownHouseId = "house-1";
  boardReads = 0;
  boardOrders.length = 0;

  const [first, second] = await Promise.all([GET(request()), GET(request())]);
  for (const response of [first, second]) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), {
      houses: expectedHouses,
      ownHouseId: "house-1",
    });
  }
  assert.equal(boardReads, 1);
  assert.deepEqual(boardOrders, [
    ["rank", { ascending: true }],
    ["reached_at", { ascending: true }],
    ["house_name", { ascending: true }],
  ]);

  // The ranking is shared; ownHouseId still comes from each session.
  ownHouseId = null;
  const noHouse = await GET(request());
  assert.equal(noHouse.status, 200);
  assert.deepEqual(await noHouse.json(), {
    houses: expectedHouses,
    ownHouseId: null,
  });
  assert.equal(boardReads, 1);
});

test("GET /api/leaderboard reads again once the cache expires", async (t) => {
  viewer = "camper";
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 60_000 });
  boardReads = 0;

  await GET(request());
  t.mock.timers.tick(2_999);
  await GET(request());
  assert.equal(boardReads, 1);

  t.mock.timers.tick(2);
  await GET(request());
  assert.equal(boardReads, 2);
});
