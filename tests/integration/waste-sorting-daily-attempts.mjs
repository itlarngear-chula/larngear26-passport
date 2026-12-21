import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import {
  GET,
  POST,
} from "../../src/app/api/games/waste-sorting/attempts/route.ts";
import { POST as submit } from "../../src/app/api/games/waste-sorting/results/route.ts";
import { authDatabase, issueSession } from "../../src/lib/auth/session.ts";

const dbName = process.env.WASTE_TEST_DATABASE;
assert.match(dbName ?? "", /^codex_waste200_[a-f0-9]{12}$/);
assert.equal(process.env.WASTE_DISPOSABLE_DB, "yes");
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
// The fixture database keeps the default camp start, so the game is still open.
const pristine = { attemptsUsed: 0, remainingAttempts: 3, closed: false };
assert.deepEqual(await check(await status(cookie)), pristine);
assert.deepEqual(await check(await status(cookie)), pristine);
const replay = await check(await start(cookie, oldRequest));
assert.equal(replay.attemptId, oldAttempt);
assert.equal(replay.attemptNumber, null);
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
  closed: false,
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
  closed: false,
});
assert.deepEqual(await check(await status(otherCookie)), pristine);
assert.equal(
  sql(
    `select count(*) from public.waste_sorting_attempts where camper_id='${camper}'`,
  ),
  "6",
);

async function submitScore(attemptId, finalScore, status = 200) {
  return check(
    await submit(
      new NextRequest(origin + "/api/games/waste-sorting/results", {
        method: "POST",
        headers: { origin, cookie },
        body: JSON.stringify({ attemptId, finalScore }),
      }),
    ),
    status,
  );
}

assert.equal(
  (await submitScore(third.attemptId, 5_050, 400)).error.code,
  "VALIDATION_ERROR",
);
assert.equal(
  (await submitScore(third.attemptId, 125, 400)).error.code,
  "VALIDATION_ERROR",
);
assert.equal((await submitScore(third.attemptId, 5_000)).finalScore, 5_000);
assert.equal((await submitScore(third.attemptId, 5_000)).finalScore, 5_000);
console.log(
  "PASS new results enforce the 5,000 maximum and 50-point increments; retries are idempotent",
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
  closed: false,
});
console.log(
  "PASS Bangkok midnight, fresh daily quota, preserved prior results, status auth, concurrent starts, third active resume, fourth rejected, and separate camper quotas",
);

// Pin the existing RPC's clock in this disposable transaction so this case
// can exercise a live cross-midnight resume at any time of day.
const midnightCamper = "20000000-0000-4000-8000-000000000021";
const midnightAttempt = "20000000-0000-4000-8000-000000000022";
const midnightRequest = "20000000-0000-4000-8000-000000000023";
assert.equal(
  sql(`begin;
    do $fixture$
    begin
      execute replace(
        pg_get_functiondef('public.start_waste_sorting_attempt(uuid,uuid)'::regprocedure),
        'clock_timestamp()',
        quote_literal('2026-12-23 00:00:05+07') || '::timestamptz'
      );
    end;
    $fixture$;
    insert into public.campers(id,lg_id) values ('${midnightCamper}','DAILY-MIDNIGHT');
    insert into public.waste_sorting_attempts(id,camper_id,attempt_number,started_at)
    values ('${midnightAttempt}','${midnightCamper}',3,'2026-12-22 23:59:45+07');
    select attempt_id, attempt_number is null, remaining_attempts, remaining_ms
    from public.start_waste_sorting_attempt('${midnightCamper}', '${midnightRequest}');
    select count(*) from public.waste_sorting_attempts where camper_id='${midnightCamper}';
    rollback;`).replaceAll("\r", ""),
  `${midnightAttempt}|t|3|10000\n1`,
);
console.log(
  "PASS active midnight resume keeps the original timer and all three new-day plays",
);

const basil = "00000000-0000-4000-8000-000000000001";
const baboon = "00000000-0000-4000-8000-000000000008";
const wrapA = "20000000-0000-4000-8000-000000000041";
const wrapB = "20000000-0000-4000-8000-000000000042";
const wrapC = "20000000-0000-4000-8000-000000000043";

sql(`insert into public.campers(id, lg_id, house_id) values
    ('${wrapA}', 'DAILY-WRAP-1', '${basil}'), ('${wrapB}', 'DAILY-WRAP-2', '${basil}'),
    ('${wrapC}', 'DAILY-WRAP-3', '${baboon}');
  insert into public.waste_sorting_attempts(id, camper_id, attempt_number, started_at) values
    ('20000000-0000-4000-8000-000000000051', '${wrapA}', 1, '2026-12-22 10:00:00+07'),
    ('20000000-0000-4000-8000-000000000052', '${wrapA}', 2, '2026-12-22 23:59:29+07'),
    ('20000000-0000-4000-8000-000000000053', '${wrapA}', 3, '2026-12-22 23:59:45+07'),
    ('20000000-0000-4000-8000-000000000054', '${wrapA}', 1, '2026-12-24 10:00:00+07'),
    ('20000000-0000-4000-8000-000000000055', '${wrapB}', 1, '2026-12-22 13:00:00+07'),
    ('20000000-0000-4000-8000-000000000056', '${wrapB}', 1, '2026-12-23 13:00:00+07'),
    ('20000000-0000-4000-8000-000000000057', '${wrapC}', 1, '2026-12-22 13:00:00+07');
  insert into public.waste_sorting_results(attempt_id, final_score, submitted_at) values
    ('20000000-0000-4000-8000-000000000051',1200,'2026-12-22 10:00:31+07'),
    ('20000000-0000-4000-8000-000000000052',2800,'2026-12-23 00:00:08+07'),
    ('20000000-0000-4000-8000-000000000053',900,'2026-12-23 00:00:16+07'),
    ('20000000-0000-4000-8000-000000000054',3000,'2026-12-24 10:00:31+07'),
    ('20000000-0000-4000-8000-000000000055',700,'2026-12-22 13:00:31+07'),
    ('20000000-0000-4000-8000-000000000057',0,'2026-12-22 13:00:31+07');`);

const { data: rows, error } = await authDatabase()
  .from("waste_sorting_daily_best")
  .select("house_id, camper_id, completed_on, best_score")
  .eq("house_id", basil)
  .gte("completed_on", "2026-12-22")
  .lt("completed_on", "2026-12-25")
  .order("camper_id")
  .order("completed_on");
assert.equal(error, null);
assert.deepEqual(rows, [
  {
    house_id: basil,
    camper_id: wrapA,
    completed_on: "2026-12-22",
    best_score: 2800,
  },
  {
    house_id: basil,
    camper_id: wrapA,
    completed_on: "2026-12-23",
    best_score: 900,
  },
  {
    house_id: basil,
    camper_id: wrapA,
    completed_on: "2026-12-24",
    best_score: 3000,
  },
  {
    house_id: basil,
    camper_id: wrapB,
    completed_on: "2026-12-22",
    best_score: 700,
  },
]);
assert.equal(
  rows.reduce((sum, row) => sum + row.best_score, 0),
  7400,
);
assert.equal(
  sql(`select best_score from public.waste_sorting_daily_best
  where house_id='${baboon}' and camper_id='${wrapC}'`),
  "0",
);
assert.equal(
  sql(`select has_table_privilege('anon','public.waste_sorting_daily_best','select'),
    has_table_privilege('authenticated','public.waste_sorting_daily_best','select'),
    has_table_privilege('service_role','public.waste_sorting_daily_best','update')`),
  "f|f|f",
);
console.log(
  "PASS Wrap server read: best raw scores per Camper and Bangkok completion date, including non-Gear days, no unfinished rounds or cross-house rows",
);
