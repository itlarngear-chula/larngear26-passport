/* Run only against a disposable PostgREST database seeded with the eight houses and test Admins. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { issueSession } from "../../src/lib/auth/session.ts";
import { POST as preview } from "../../src/app/api/admin/gear/import/preview/route.ts";
import { POST as commit } from "../../src/app/api/admin/gear/import/[batchId]/commit/route.ts";
import { POST as adjust } from "../../src/app/api/admin/gear/adjustments/route.ts";
import {
  GET as readTarget,
  PUT as enter,
} from "../../src/app/api/admin/gear/houses/[houseId]/bases/[base]/route.ts";
import { GET as houses } from "../../src/app/api/admin/gear/houses/route.ts";
import { GET as history } from "../../src/app/api/admin/gear/transactions/route.ts";
import { setGearTarget } from "../../src/lib/gear/service.ts";

if (
  process.env.GEAR_DISPOSABLE_DB !== "yes" ||
  new URL(process.env.SUPABASE_URL).hostname !== "127.0.0.1"
)
  throw new Error("Requires disposable local database");
const base = "http://localhost:3000";
async function session(id) {
  const res = NextResponse.json({});
  await issueSession(res, { id, role: "admin" });
  return "lg_passport_session=" + res.cookies.get("lg_passport_session").value;
}
const admin = await session("20300000-0000-4000-8000-000000000001"),
  staff = await session("20300000-0000-4000-8000-000000000002");
function req(method = "GET", body, cookie = admin, query = "") {
  const headers = { origin: base, cookie };
  if (typeof body === "string") headers["content-type"] = "application/json";
  return new NextRequest(base + "/api/admin/gear" + query, {
    method,
    body,
    headers,
  });
}
async function check(resp, status = 200) {
  const data = await resp.json();
  assert.equal(resp.status, status, JSON.stringify(data));
  return data;
}
async function upload(csv, cookie = admin) {
  const form = new FormData();
  form.set("file", new File([csv], "Sheet1.csv", { type: "text/csv" }));
  return preview(req("POST", form, cookie));
}
const read = (name) =>
  readFile(
    new URL(
      "../fixtures/gear/acty-sheet1-example-" + name + ".csv",
      import.meta.url,
    ),
    "utf8",
  );
const first = await read("first"),
  corrected = await read("corrected");
async function confirm(
  batchId,
  operationId = crypto.randomUUID(),
  cookie = admin,
) {
  return commit(req("POST", JSON.stringify({ operationId }), cookie), {
    params: Promise.resolve({ batchId }),
  });
}
const balances = async () => (await check(await houses(req()))).items;
const total = async () => (await balances()).reduce((s, h) => s + h.balance, 0);
assert.equal(await total(), 0);
await check(await houses(req("GET", undefined, "")), 401);
await check(await upload(first, staff), 403);
const actorHouses = await balances(),
  houseId = actorHouses[0].houseId;
assert.equal(actorHouses.length, 8);
assert.ok(actorHouses[0].houseName);
let stale;
for (const [csv, expected, changed, sum] of [
  [first, 1185000, 40, 1185000],
  [corrected, 2500, 3, 1187500],
  [corrected, 0, 0, 1187500],
]) {
  const p = await check(await upload(csv));
  assert.deepEqual(p.errors, []);
  assert.deepEqual(p.pending, []);
  assert.equal(p.rows.length, 40);
  assert.equal(
    p.rows.reduce((s, r) => s + r.delta, 0),
    expected,
  );
  if (changed === 3)
    assert.deepEqual(
      p.rows
        .filter((r) => r.delta)
        .map((r) => r.delta)
        .sort((a, b) => a - b),
      [-10000, 2500, 10000],
    );
  if (!stale) stale = (await check(await upload(csv))).batchId;
  const saved = await check(await confirm(p.batchId));
  assert.equal(saved.changed, changed);
  assert.equal(saved.unchanged, 40 - changed);
  assert.equal(await total(), sum);
  await check(await confirm(p.batchId), 409);
  console.log("PASS import", {
    changed,
    unchanged: 40 - changed,
    delta: expected,
    sum,
  });
}
assert.equal(
  (await check(await confirm(stale), 409)).error.code,
  "STALE_PREVIEW",
);
let page = await check(await history(req("GET", undefined, admin, "?limit=2")));
assert.equal(page.items.length, 2);
const adminPage = await check(
  await history(req("GET", undefined, admin, "?limit=2&scope=admin")),
);
assert.deepEqual(adminPage, page);
for (const scope of ["scope=admni", "scope=", "scope=admin&scope=admni"]) {
  const invalid = await check(
    await history(req("GET", undefined, admin, "?" + scope)),
    400,
  );
  assert.equal(invalid.error.code, "INVALID_QUERY");
}
const next = await check(
  await history(
    req("GET", undefined, admin, "?limit=2&cursor=" + page.nextCursor),
  ),
);
assert.notEqual(next.items[0].id, page.items[1].id);
const op = crypto.randomUUID();
const adjustment = (amount) =>
  adjust(
    req(
      "POST",
      JSON.stringify({
        houseId,
        operationId: op,
        amount,
        reason: "Test correction",
      }),
    ),
  );
await check(await adjustment(-1), 201);
await check(await adjustment(-1), 409);
const target = {
  houseId,
  source: "waste_sorting",
  sourceRef: "day-1",
  targetGear: 0,
  operationId: crypto.randomUUID(),
};
assert.equal((await setGearTarget(target)).delta, 0);
await assert.rejects(setGearTarget(target), /DUPLICATE_OPERATION/);
async function snapshot(id) {
  const balance = (await balances()).find((h) => h.houseId === id).balance;
  const ledger = [];
  let cursor;
  do {
    const query = new URLSearchParams({ houseId: id, limit: "100" });
    if (cursor) query.set("cursor", cursor);
    const page = await check(
      await history(req("GET", undefined, admin, "?" + query)),
    );
    ledger.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(
    ledger.reduce((sum, t) => sum + BigInt(t.amount), 0n),
    BigInt(balance),
  );
  return { balance, ledger };
}
const beforeRace = await snapshot(houseId);
const jobs = await Promise.all(
  [20, 35].map((targetGear) =>
    setGearTarget({ ...target, targetGear, operationId: crypto.randomUUID() }),
  ),
);
const afterRace = await snapshot(houseId);
const raceEntries = afterRace.ledger.filter(
  (t) => t.source === "waste_sorting" && t.sourceRef === "day-1",
);
assert.equal(raceEntries.length, 2);
const firstRaceJob = jobs.find((j) => j.previousTarget === 0);
const lastRaceJob = jobs.find((j) => j.previousTarget !== 0);
assert.ok(firstRaceJob && lastRaceJob);
assert.equal(lastRaceJob.previousTarget, firstRaceJob.targetGear);
assert.deepEqual(
  new Set(raceEntries.map((t) => t.id)),
  new Set(jobs.map((j) => j.transactionId)),
);
assert.equal(
  raceEntries.reduce((sum, t) => sum + t.amount, 0),
  lastRaceJob.targetGear,
);
assert.equal(afterRace.balance, beforeRace.balance + lastRaceJob.targetGear);
const response = await enter(
  req(
    "PUT",
    JSON.stringify({ operationId: crypto.randomUUID(), targetGear: 123 }),
  ),
  { params: Promise.resolve({ houseId, base: "extra" }) },
);
assert.equal((await check(response)).delta, 123);
const invalid = await check(await upload("base,house,gear\ntest,unknown,20\n"));
assert.equal(invalid.errors.length, 1);
await check(await confirm(invalid.batchId), 400);
const overflow = await enter(
  req(
    "PUT",
    JSON.stringify({
      operationId: crypto.randomUUID(),
      targetGear: Number.MAX_SAFE_INTEGER,
    }),
  ),
  { params: Promise.resolve({ houseId, base: "overflow" }) },
);
await check(overflow, 400);
console.log(
  "PASS session permissions, stale/repeated batches, history, manual adjustment, target concurrency, unsafe balance",
);

async function moveBalance(id, to) {
  const { balance } = await snapshot(id);
  if (balance !== to)
    await check(
      await adjust(
        req(
          "POST",
          JSON.stringify({
            houseId: id,
            operationId: crypto.randomUUID(),
            amount: to - balance,
            reason: "Boundary fixture",
          }),
        ),
      ),
      201,
    );
}
async function makeBatch(lines) {
  const batch = await check(
    await upload(["base,house,gear", ...lines].join("\n")),
  );
  assert.deepEqual(batch.errors, []);
  return batch;
}
const upper = actorHouses[2].houseId,
  lower = actorHouses[3].houseId;
for (const [id, bound] of [
  [upper, Number.MAX_SAFE_INTEGER],
  [lower, 0],
]) {
  // At the ceiling sort the credit first; at the floor sort the debit first.
  const from = bound === 0 ? "a-source" : "z-source",
    to = bound === 0 ? "z-dest" : "a-dest";
  const seed = await makeBatch([[from, id, 1].join(",")]);
  await check(await confirm(seed.batchId));
  await moveBalance(id, bound);
  const batch = await makeBatch([
    [from, id, 0].join(","),
    [to, id, 1].join(","),
  ]);
  assert.equal((await check(await confirm(batch.batchId))).changed, 2);
  const state = await snapshot(id);
  assert.equal(state.balance, bound);
  for (const row of batch.rows) {
    const entry = state.ledger.find((t) => t.operationId === row.operationId);
    assert.equal(entry.amount, row.delta);
    const first = bound === 0 ? row.delta > 0 : row.delta < 0;
    assert.equal(entry.balanceAfter, bound + (first ? row.delta : 0));
  }
}
console.log(
  "PASS mixed debits and credits at maximum safe balance and at zero",
);
const firstHouse = actorHouses[0].houseId,
  secondHouse = actorHouses[1].houseId;
assert.ok(firstHouse < secondHouse);
const secondTarget = await makeBatch([
  ["rollback-test", secondHouse, 5].join(","),
]);
await check(await confirm(secondTarget.batchId));
await moveBalance(secondHouse, 0);
const rollback = await makeBatch([
  ["rollback-test", firstHouse, 10].join(","),
  ["rollback-test", secondHouse, 0].join(","),
]);
const beforeFailure = await Promise.all([
  snapshot(firstHouse),
  snapshot(secondHouse),
]);
const confirmationId = crypto.randomUUID();
assert.equal(
  (await check(await confirm(rollback.batchId, confirmationId), 409)).error
    .code,
  "INSUFFICIENT_GEAR",
);
assert.deepEqual(
  await Promise.all([snapshot(firstHouse), snapshot(secondHouse)]),
  beforeFailure,
);
await moveBalance(secondHouse, 5);
assert.equal(
  (await check(await confirm(rollback.batchId, confirmationId))).changed,
  2,
);
assert.equal(
  (await snapshot(firstHouse)).balance,
  beforeFailure[0].balance + 10,
);
assert.equal((await snapshot(secondHouse)).balance, 0);
console.log(
  "PASS mid-batch rollback preserves both ledgers and allows retry with the same operation ID",
);

const edgeHouse = actorHouses[4].houseId;
await moveBalance(edgeHouse, 0);
const maxGear = Number.MAX_SAFE_INTEGER;
async function edgeImport(entries) {
  const batch = await makeBatch(
    entries.map(([key, value]) => [key, edgeHouse, value].join(",")),
  );
  const saved = await check(await confirm(batch.batchId));
  assert.equal(saved.changed, entries.length);
}
await edgeImport([["z", maxGear]]);
await moveBalance(edgeHouse, 0);
await edgeImport([
  ["a", 1],
  ["b", maxGear],
  ["z", 0],
]);
assert.equal((await snapshot(edgeHouse)).balance, 1);
// Neither whole delta fits from the interior; every stored balance remains exact.
await edgeImport([
  ["b", 0],
  ["z", maxGear],
]);
const interior = await snapshot(edgeHouse);
assert.equal(interior.balance, 1);
for (const [key, value] of [
  ["b", 0n],
  ["z", BigInt(maxGear)],
]) {
  assert.equal(
    interior.ledger
      .filter((t) => t.source === "base_activity" && t.sourceRef === key)
      .reduce((sum, t) => sum + BigInt(t.amount), 0n),
    value,
  );
}
console.log("PASS multi-base reallocation with full-size offsetting deltas");

if (process.env.ACTY_TEST_CSV_PATH) {
  const actyFile = await readFile(process.env.ACTY_TEST_CSV_PATH, "utf8");
  const totalsBefore = await balances();
  const real = await check(await upload(actyFile));
  assert.deepEqual(await balances(), totalsBefore);
  assert.deepEqual(real.errors, []);
  assert.deepEqual(
    real.rows.map((row) => [row.base, row.targetGear]),
    [
      ["day1-base4", 7500],
      ["day1-base2", 8000],
    ],
  );
  assert.ok(real.pending.some((issue) => issue.field === "day2-ranking"));
  const expectedBalances = totalsBefore.map(({ houseId, balance }) => ({
    houseId,
    balance:
      balance +
      real.rows
        .filter((row) => row.houseId === houseId)
        .reduce((sum, row) => sum + row.delta, 0),
  }));
  const readBalances = async () =>
    (await balances()).map(({ houseId, balance }) => ({ houseId, balance }));
  assert.equal((await check(await confirm(real.batchId))).changed, 2);
  assert.deepEqual(await readBalances(), expectedBalances);
  const repeated = await check(await upload(actyFile));
  assert.ok(repeated.rows.every((row) => row.delta === 0));
  assert.deepEqual(await check(await confirm(repeated.batchId)), {
    batchId: repeated.batchId,
    changed: 0,
    unchanged: 2,
  });
  assert.deepEqual(await readBalances(), expectedBalances);
  console.log(
    "PASS direct Acty CSV with partial Day 1, pending Day 2, and no duplicate Gear on re-upload",
  );
}

{
  const house = (await balances())[0];
  const params = Promise.resolve({
    houseId: house.houseId,
    base: "day1-base4",
  });
  const initial = await check(
    await readTarget(req("GET", undefined, staff), { params }),
  );
  const next = initial.targetGear + 50;
  const writeTarget = (cookie) =>
    enter(
      req(
        "PUT",
        JSON.stringify({
          targetGear: next,
          previousTarget: initial.targetGear,
          operationId: crypto.randomUUID(),
        }),
        cookie,
      ),
      { params },
    );
  await check(await writeTarget(staff), 403);
  const changed = await check(await writeTarget(admin));
  assert.equal(changed.delta, 50);

  const csv =
    "base,house,gear\nday1-base4," + house.houseId + "," + (next + 50);
  const batch = await check(await upload(csv));
  assert.equal(batch.rows[0].delta, 50);
  await check(await confirm(batch.batchId, crypto.randomUUID(), staff), 403);
  await check(await confirm(batch.batchId));
  const repeat = await check(await upload(csv));
  assert.equal(repeat.rows[0].delta, 0);

  const manual = (cookie) =>
    req(
      "POST",
      JSON.stringify({
        houseId: house.houseId,
        amount: -1,
        reason: "Day 4 purchase",
        operationId: crypto.randomUUID(),
      }),
      cookie,
    );
  await check(await adjust(manual(staff)), 403);
  const debit = await check(await adjust(manual(admin)), 201);
  assert.equal(debit.transaction.amount, -1);
  assert.equal(debit.transaction.reason, "Day 4 purchase");
  console.log(
    "PASS IT Super Admin can correct a base, confirm an import, and record a purchase adjustment; Staff can only read Gear",
  );
}
