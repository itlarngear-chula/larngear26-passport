import assert from "node:assert/strict";
import { mock, test } from "node:test";

let recalculations = 0;

mock.module("@/lib/gear/recalculate", {
  namedExports: {
    async recalculateGear() {
      recalculations += 1;
      return { changed: 0, houses: [], sources: {} };
    },
  },
});

const { POST } = await import("@/app/api/cron/gear/route");
const { createGearCronHandler } = await import("../cloudflare/gear-cron");

const ctx = { waitUntil() {} };

test("scheduled run passes the cron route's bearer check", async () => {
  process.env.GEAR_CRON_SECRET = "cron-secret";
  recalculations = 0;
  const env = { GEAR_CRON_SECRET: "cron-secret" };
  const seen: Array<{ request: Request; env: unknown; ctx: unknown }> = [];

  await createGearCronHandler(
    async (request: Request, passedEnv: typeof env, passedCtx: typeof ctx) => {
      seen.push({ request, env: passedEnv, ctx: passedCtx });
      return POST(request);
    },
  )({}, env, ctx);

  assert.equal(recalculations, 1);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].request.method, "POST");
  assert.equal(new URL(seen[0].request.url).pathname, "/api/cron/gear");
  assert.equal(seen[0].env, env);
  assert.equal(seen[0].ctx, ctx);
});

test("scheduled run fails when the cron route rejects it", async () => {
  process.env.GEAR_CRON_SECRET = "a-different-secret";
  recalculations = 0;

  await assert.rejects(
    createGearCronHandler(POST)({}, { GEAR_CRON_SECRET: "cron-secret" }, ctx),
    /HTTP 401/,
  );
  assert.equal(recalculations, 0);
});

test("scheduled run fails without calling the app when the secret is missing", async () => {
  let calls = 0;

  await assert.rejects(
    createGearCronHandler(async () => {
      calls += 1;
      return new Response(null);
    })({}, {}, ctx),
    /GEAR_CRON_SECRET/,
  );
  assert.equal(calls, 0);
});
