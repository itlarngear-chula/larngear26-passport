import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import {
  GET,
  POST,
} from "../../src/app/api/games/waste-sorting/attempts/route.ts";
import { POST as submit } from "../../src/app/api/games/waste-sorting/results/route.ts";
import { issueSession } from "../../src/lib/auth/session.ts";

const dbName = process.env.GEAR_TEST_DATABASE;
assert.match(dbName ?? "", /^codex_gear203_[a-f0-9]{12}$/);
assert.equal(process.env.GEAR_DISPOSABLE_DB, "yes");
assert.equal(new URL(process.env.SUPABASE_URL).hostname, "127.0.0.1");

function sql(statement) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_larngear26-passport",
      "psql",
      "-qAt",
      "-U",
      "postgres",
      "-d",
      dbName,
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: statement, encoding: "utf8" },
  ).trim();
}

const camper = "20000000-0000-4000-8000-000000000001";
const secondCamper = "20000000-0000-4000-8000-000000000002";
const oldRequest = "20000000-0000-4000-8000-000000000010";
const oldAttempt = "20000000-0000-4000-8000-000000000011";
const origin = "http://localhost:3000";
const attemptsUrl = origin + "/api/games/waste-sorting/attempts";

async function session(role, id) {
  const response = NextResponse.json({});
  assert.equal(await issueSession(response, { role, id }), true);
  return `lg_passport_session=${response.cookies.get("lg_passport_session").value}`;
}

async function check(response, expected = 200) {
  const payload = await response.json();
  assert.equal(response.status, expected, JSON.stringify(payload));
  assert.equal(response.headers.get("cache-control"), "no-store");
  return payload;
}

function status(cookie) {
  return GET(new NextRequest(attemptsUrl, { headers: { cookie } }));
}
function start(cookie, startRequestId) {
  return POST(
    new NextRequest(attemptsUrl, {
      method: "POST",
      headers: { origin, cookie },
      body: JSON.stringify({ startRequestId }),
    }),
  );
}

if (process.env.WASTE_DAILY_UPGRADE !== "yes") {
  sql(`insert into public.campers (id, lg_id) values ('${camper}', 'DAILY-1');
    insert into public.waste_sorting_attempts (id, camper_id, attempt_number, started_at)
    select id::uuid, '${camper}', attempt_number,
      (((statement_timestamp() at time zone 'Asia/Bangkok')::date - 1)
       + time '12:00') at time zone 'Asia/Bangkok'
    from (values ('${oldAttempt}', 1), ('20000000-0000-4000-8000-000000000012', 2),
      ('20000000-0000-4000-8000-000000000013', 3)) as previous(id, attempt_number);
    insert into public.waste_sorting_start_requests values ('${camper}', '${oldRequest}', '${oldAttempt}');
    insert into public.waste_sorting_results (attempt_id, final_score) values ('${oldAttempt}', 100);`);
}

sql(`insert into public.campers (id, lg_id) values ('${secondCamper}', 'DAILY-2');
  insert into public.waste_sorting_attempts (camper_id, attempt_number, started_at)
  values ('${secondCamper}', 1, '2025-12-21 16:59:59+00'),
         ('${secondCamper}', 1, '2025-12-21 17:00:00+00');`);
assert.equal(
  sql(`select string_agg(play_date::text, ',' order by started_at)
    from public.waste_sorting_attempts where camper_id='${secondCamper}'`),
  "2025-12-21,2025-12-22",
);
assert.equal(
  sql(
    "select has_function_privilege('authenticated', 'public.get_waste_sorting_attempt_status(uuid)', 'execute')",
  ),
  "f",
);

const cookie = await session("camper", camper);
const otherCookie = await session("camper", secondCamper);
const adminCookie = await session(
  "admin",
  "20300000-0000-4000-8000-000000000001",
);
await check(await status(""), 401);
await check(await status(adminCookie), 403);
const pristine = { attemptsUsed: 0, remainingAttempts: 3 };
assert.deepEqual(await check(await status(cookie)), pristine);
assert.deepEqual(await check(await status(cookie)), pristine);
const replay = await check(await start(cookie, oldRequest));
assert.equal(replay.attemptId, oldAttempt);
assert.equal(replay.remainingAttempts, 3);
assert.equal(replay.remainingMs, 0);

const starts = await Promise.all(
  Array.from({ length: 5 }, async () =>
    check(await start(cookie, crypto.randomUUID())),
  ),
);
const first = starts[0];
for (const attempt of starts) {
  assert.equal(attempt.attemptId, first.attemptId);
  assert.equal(attempt.attemptNumber, 1);
  assert.equal(attempt.remainingAttempts, 2);
}
assert.deepEqual(await check(await status(cookie)), {
  attemptsUsed: 1,
  remainingAttempts: 2,
});

function expire(attemptId) {
  // Advance the fixture within its Bangkok day without a real cooldown delay.
  sql(`update public.waste_sorting_attempts
    set started_at=greatest(started_at-interval '1 minute',
      play_date::timestamp at time zone 'Asia/Bangkok')
    where id='${attemptId}'`);
}

expire(first.attemptId);
const second = await check(await start(cookie, crypto.randomUUID()));
assert.equal(second.attemptNumber, 2);
assert.equal(second.remainingAttempts, 1);
expire(second.attemptId);
const third = await check(await start(cookie, crypto.randomUUID()));
assert.equal(third.attemptNumber, 3);
assert.equal(third.remainingAttempts, 0);
assert.equal(
  (await check(await start(cookie, crypto.randomUUID()))).attemptId,
  third.attemptId,
);
expire(third.attemptId);
assert.equal(
  (await check(await start(cookie, crypto.randomUUID()), 409)).error.code,
  "ATTEMPT_LIMIT_REACHED",
);
assert.deepEqual(await check(await status(cookie)), {
  attemptsUsed: 3,
  remainingAttempts: 0,
});
assert.deepEqual(await check(await status(otherCookie)), pristine);
assert.equal(
  sql(
    `select count(*) from public.waste_sorting_attempts where camper_id='${camper}'`,
  ),
  "6",
);

const result = await check(
  await submit(
    new NextRequest(origin + "/api/games/waste-sorting/results", {
      method: "POST",
      headers: { origin, cookie },
      body: JSON.stringify({ attemptId: oldAttempt, finalScore: 100 }),
    }),
  ),
);
assert.equal(result.finalScore, 100);
assert.deepEqual(await check(await status(cookie)), {
  attemptsUsed: 3,
  remainingAttempts: 0,
});
console.log(
  "PASS Bangkok midnight, fresh daily quota, preserved prior results, status auth, concurrent starts, third active resume, fourth rejected, and separate camper quotas",
);
