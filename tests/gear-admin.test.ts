import { runWithAfter } from "./integration/next-after.mjs";
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { NextRequest } from "next/server";
import { AuthError } from "@/lib/auth/errors";
import { GearRequestError, gearAdminClient } from "@/lib/gear/admin-client";

const houseId = "10000000-0000-4000-8000-000000000001";
const userId = "20000000-0000-4000-8000-000000000001";
const attemptId = "30000000-0000-4000-8000-000000000001";
const resultId = "40000000-0000-4000-8000-000000000001";
const postedAt = "2026-12-22T05:00:00.000Z";
const origin = "https://passport.test";
const adminGearPath = "/api/admin/gear";
const basePath = `${adminGearPath}/houses/${houseId}/bases/day1-base1`;
const baseContext = {
  params: Promise.resolve({ houseId, base: "day1-base1" }),
};

let role: "super_admin" | "staff" | "camper";
let exportRows: Array<{
  house_name: string;
  amounts: Record<string, string>;
  total: string;
}>;
let wordle: Array<{
  house_id: string;
  day: number;
  correct_campers: number;
}> | null;
let gameInputsError: { message: string } | null;
let gameTotals: Array<{
  house_id: string;
  source: string;
  total: number;
  updated_at: string;
}>;

const rpc = mock.fn(
  (...args: [name: string, params?: Record<string, unknown>]) => {
    const [name] = args;
    switch (name) {
      case "gear_acty_export":
        return { data: exportRows, error: null };
      case "gear_source_total":
        return { data: 7_500, error: null };
      case "gear_game_inputs":
        return {
          data: {
            config: {
              gear_days: [1, 2, 3],
              wordle_daily_cap: 10_000,
              waste_sorting_cap: 35_000,
              mini_game_total_cap: 135_000,
              waste_sorting_reference_score: 2_000,
              rounding_step: 100,
            },
            houses: [{ house_id: houseId, members: 2, revision: 0 }],
            wordle,
            waste_sorting: [{ house_id: houseId, day: 1, best_score: 1_000 }],
          },
          error: gameInputsError,
        };
      case "gear_game_totals":
        return { data: gameTotals, error: null };
      case "apply_gear_game_targets":
        return { data: { changed: 1 }, error: null };
      case "submit_waste_sorting_result":
        return {
          single: async () => ({
            data: {
              outcome: "SAVED",
              result_id: resultId,
              final_score: 1_000,
              submitted_at: postedAt,
            },
            error: null,
          }),
        };
      default:
        throw new Error(`Unexpected Gear RPC ${name}`);
    }
  },
);

process.env.SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      rpc,
      from: (table: string) => {
        assert.ok(
          table === "camper_login_sessions" || table === "gear_accounts",
        );
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data:
                  table === "gear_accounts"
                    ? { house_id: houseId }
                    : {
                        expires_at: new Date(Date.now() + 60_000).toISOString(),
                        admin: role === "camper" ? null : { id: userId, role },
                        camper:
                          role === "camper"
                            ? {
                                id: userId,
                                lg_id: "LG-0001",
                                house_id: houseId,
                                deactivated_at: null,
                              }
                            : null,
                      },
                error: null,
              }),
            }),
          }),
        };
      },
    }),
  },
});

const { GET: getExport } = await import("@/app/api/admin/gear/export/route");
const { GET: getSummary } =
  await import("@/app/api/admin/gear/game-summary/route");
const { GET: getBase, PUT: putBase } =
  await import("@/app/api/admin/gear/houses/[houseId]/bases/[base]/route");
const { POST: postRecalculate } =
  await import("@/app/api/admin/gear/recalculate/route");
const { POST: postResult } =
  await import("@/app/api/games/waste-sorting/results/route");

function request(path: string, method = "GET", body?: object, signedIn = true) {
  const headers = new Headers({ origin });
  if (signedIn) headers.set("cookie", `lg_passport_session=${"a".repeat(43)}`);
  return new NextRequest(origin + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  role = "super_admin";
  rpc.mock.resetCalls();
  exportRows = [
    {
      house_name: '  =บ้าน"หนึ่ง',
      amounts: {
        base_activity: "9000",
        wordle_daily_day_3: "5000",
        manual: "-1000",
      },
      total: "13000",
    },
  ];
  wordle = [{ house_id: houseId, day: 3, correct_campers: 1 }];
  gameInputsError = null;
  gameTotals = [
    {
      house_id: houseId,
      source: "waste_sorting",
      total: 7_500,
      updated_at: "2026-12-22T04:00:00Z",
    },
    {
      house_id: houseId,
      source: "wordle_daily",
      total: 5_000,
      updated_at: postedAt,
    },
  ];
});

test("Gear export selects the period, preserves column order, and quotes spreadsheet cells", async () => {
  role = "staff";
  const all = await getExport(request(adminGearPath + "/export"));
  assert.equal(all.status, 200);
  assert.equal(all.headers.get("cache-control"), "no-store");
  assert.equal(
    all.headers.get("content-disposition"),
    'attachment; filename="lg26-gear-all.csv"',
  );
  const bytes = new Uint8Array(await all.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 3)], [239, 187, 191]);
  assert.equal(
    new TextDecoder().decode(bytes),
    "house,base_activity,waste_sorting_day_1,waste_sorting_day_2,waste_sorting_day_3,wordle_daily_day_1,wordle_daily_day_2,wordle_daily_day_3,manual,wordle_bonus,badge,other,total\r\n" +
      `"'  =บ้าน""หนึ่ง",9000,0,0,0,0,0,5000,-1000,0,0,0,13000\r\n`,
  );

  exportRows[0].total = "8000";
  const filtered = await getExport(
    request(adminGearPath + "/export?period=day1-2"),
  );
  assert.equal(filtered.status, 200);
  assert.equal(
    filtered.headers.get("content-disposition"),
    'attachment; filename="lg26-gear-day1-2.csv"',
  );
  assert.equal(
    await filtered.text(),
    "house,base_activity,waste_sorting_day_1,waste_sorting_day_2,wordle_daily_day_1,wordle_daily_day_2,manual,total\r\n" +
      `"'  =บ้าน""หนึ่ง",9000,0,0,0,0,-1000,8000\r\n`,
  );
  assert.deepEqual(
    rpc.mock.calls.map(({ arguments: args }) => args),
    [
      ["gear_acty_export", { p_day1_2: false }],
      ["gear_acty_export", { p_day1_2: true }],
    ],
  );
});

test("Gear export rejects unknown or repeated periods before querying the ledger", async () => {
  for (const query of ["?period=day3", "?period=all&period=day1-2"]) {
    const response = await getExport(
      request(adminGearPath + "/export" + query),
    );
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "INVALID_QUERY");
  }
  assert.equal(rpc.mock.callCount(), 0);
});

test("Gear routes enforce read, write, and recalculate permissions", async () => {
  const exportPath = adminGearPath + "/export";
  const recalculatePath = adminGearPath + "/recalculate";

  assert.equal(
    (await getExport(request(exportPath, "GET", undefined, false))).status,
    401,
  );
  role = "camper";
  assert.equal((await getExport(request(exportPath))).status, 403);
  assert.equal((await getBase(request(basePath), baseContext)).status, 403);
  assert.equal(
    (await getSummary(request(adminGearPath + "/game-summary"))).status,
    403,
  );

  role = "staff";
  assert.equal(
    (await putBase(request(basePath, "PUT", {}), baseContext)).status,
    403,
  );
  assert.equal(
    (await postRecalculate(request(recalculatePath, "POST"))).status,
    403,
  );
  assert.equal(rpc.mock.callCount(), 0);
  const base = await getBase(request(basePath), baseContext);
  assert.equal(base.status, 200);
  assert.deepEqual(await base.json(), { targetGear: 7_500 });
  assert.deepEqual(rpc.mock.calls[0].arguments, [
    "gear_source_total",
    { p_house: houseId, p_source: "base_activity", p_ref: "day1-base1" },
  ]);

  role = "super_admin";
  const recalculate = await postRecalculate(request(recalculatePath, "POST"));
  assert.equal(recalculate.status, 200);
  assert.equal((await recalculate.json()).changed, 1);
  assert.equal(rpc.mock.calls.at(-1)?.arguments[0], "apply_gear_game_targets");
});

test("Gear summary separates raw results, calculated Gear, posted Gear, and unavailable inputs", async () => {
  const path = adminGearPath + "/game-summary";
  const response = await getSummary(request(path));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    updatedAt: postedAt,
    items: [
      {
        houseId,
        wasteSorting: { rawScore: 1_000, calculated: 8_800, posted: 7_500 },
        wordle: { dailyCorrect: [0, 0, 1], calculated: 5_000, posted: 5_000 },
      },
    ],
  });

  wordle = null;
  gameTotals = [];
  const unavailable = await (await getSummary(request(path))).json();
  assert.equal(unavailable.updatedAt, null);
  assert.deepEqual(unavailable.items[0].wordle, {
    dailyCorrect: null,
    calculated: null,
    posted: 0,
  });
});

test("Gear client encodes paths, uses uncached reads, and returns the CSV blob", async (t) => {
  const signal = new AbortController().signal;
  const fetch = t.mock.method(globalThis, "fetch", async (path: string) =>
    path.includes("/export")
      ? new Response("house,total\r\n", {
          headers: { "Content-Type": "text/csv" },
        })
      : Response.json({ targetGear: 7_500 }),
  );
  assert.deepEqual(
    await gearAdminClient.baseTarget("house/a", "base #1", signal),
    { targetGear: 7_500 },
  );
  assert.deepEqual(fetch.mock.calls[0].arguments, [
    "/api/admin/gear/houses/house%2Fa/bases/base%20%231",
    { cache: "no-store", signal },
  ]);
  assert.equal(
    await (await gearAdminClient.exportCsv("day1-2")).text(),
    "house,total\r\n",
  );
  assert.deepEqual(fetch.mock.calls[1].arguments, [
    "/api/admin/gear/export?period=day1-2",
    { cache: "no-store" },
  ]);
});

test("Gear client preserves write payloads and classifies HTTP failures", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ delta: -500 }),
  );
  const payload = {
    targetGear: 7_000,
    previousTarget: 7_500,
    operationId: attemptId,
  };
  assert.deepEqual(
    await gearAdminClient.saveBase(houseId, "day1-base1", payload),
    { delta: -500 },
  );
  assert.deepEqual(fetch.mock.calls[0].arguments, [
    basePath,
    {
      method: "PUT",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  ]);

  fetch.mock.mockImplementationOnce(async () =>
    Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 }),
  );
  await assert.rejects(gearAdminClient.recalculate(), {
    name: "AuthError",
    code: "FORBIDDEN",
    status: 403,
  });
  fetch.mock.mockImplementationOnce(async () =>
    Response.json({ error: { code: "STALE_BASE_TARGET" } }, { status: 409 }),
  );
  await assert.rejects(
    gearAdminClient.saveBase(houseId, "day1-base1", payload),
    (error) =>
      error instanceof GearRequestError && error.code === "STALE_BASE_TARGET",
  );
  fetch.mock.mockImplementationOnce(async () => {
    throw new TypeError("offline");
  });
  await assert.rejects(
    gearAdminClient.houses(),
    (error) => error instanceof AuthError && error.code === "NETWORK_ERROR",
  );
});

test("Waste Sorting returns the saved score before a failed Gear callback runs", async (t) => {
  role = "camper";
  gameInputsError = { message: "Gear unavailable" };
  const errorLog = t.mock.method(console, "error", () => {});
  const { response, finish } = await runWithAfter(() =>
    postResult(
      request("/api/games/waste-sorting/results", "POST", {
        attemptId,
        finalScore: 1_000,
      }),
    ),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    attemptId,
    resultId,
    finalScore: 1_000,
    submittedAt: postedAt,
  });
  assert.deepEqual(
    rpc.mock.calls.map((call) => call.arguments[0]),
    ["submit_waste_sorting_result"],
  );
  await finish();
  assert.deepEqual(
    rpc.mock.calls.map((call) => call.arguments[0]),
    ["submit_waste_sorting_result", "gear_game_inputs"],
  );
  assert.equal(errorLog.mock.callCount(), 1);
});
