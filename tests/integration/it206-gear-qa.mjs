import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { NextRequest, NextResponse } from "next/server";
import { GET as readAdmin } from "../../src/app/api/admin/gear/houses/route.ts";
import { POST as adjust } from "../../src/app/api/admin/gear/adjustments/route.ts";
import { POST as recalculate } from "../../src/app/api/admin/gear/recalculate/route.ts";
import { POST as answer } from "../../src/app/api/wordle/answer/route.ts";
import { POST as bonus } from "../../src/app/api/wordle/bonus/route.ts";
import { GET as leaderboard } from "../../src/app/api/leaderboard/route.ts";
import { issueSession } from "../../src/lib/auth/session.ts";

const database = process.env.GEAR_TEST_DATABASE;
assert.match(database ?? "", /^codex_gear203_[a-f0-9]{12}$/);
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
      "-X",
      "-U",
      "postgres",
      "-d",
      database,
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: statement, encoding: "utf8" },
  ).trim();
}

const houseA = "00000000-0000-4000-8000-000000000001";
const houseB = "00000000-0000-4000-8000-000000000002";
const camperA = "20600000-0000-4000-8000-000000000001";
const camperB = "20600000-0000-4000-8000-000000000002";
const nonPlayer = "20600000-0000-4000-8000-000000000003";
const adminId = "20300000-0000-4000-8000-000000000001";
const staffId = "20300000-0000-4000-8000-000000000002";
const origin = "http://localhost:3000";

assert.equal(sql("select count(*) from public.gear_transactions"), "0");
assert.equal(sql("select count(*) from public.campers"), "0");
sql(`insert into public.campers(id,lg_id,house_id) values
  ('${camperA}','IT206-A','${houseA}'),
  ('${camperB}','IT206-B','${houseB}'),
  ('${nonPlayer}','IT206-NO-PLAY','${houseA}');

insert into public.wordle_words(kind,day,answer,pattern,opens_at,closes_at)
values
  ('daily',1,'ADMISSION','{9}',now()-interval '1 hour',now()+interval '1 hour'),
  ('daily',2,'SIXSEVEN','{8}',now()-interval '1 hour',now()+interval '1 hour'),
  ('daily',3,'SEEYOUATCU','{3,3,2,2}',now()-interval '1 hour',now()+interval '1 hour'),
  ('daily',4,'ABCD','{4}',now()-interval '1 hour',now()+interval '1 hour'),
  ('bonus',null,'ITIMSKIBIDI','{4,7}',now()-interval '1 hour',now()+interval '1 hour')
on conflict (kind, day) do update
set answer=excluded.answer,pattern=excluded.pattern,
    opens_at=excluded.opens_at,closes_at=excluded.closes_at;

with attempts as (
  insert into public.waste_sorting_attempts(camper_id,attempt_number,started_at)
  select c.id, r.attempt_no,
         ((g.camp_start_date+d.day_offset)+r.start_time) at time zone 'Asia/Bangkok'
  from public.campers c
  cross join public.gear_config g
  cross join generate_series(0,2) d(day_offset)
  cross join (values (1,time '10:00'),(2,time '11:00'),(3,time '23:59:45')) r(attempt_no,start_time)
  where c.id in ('${camperA}','${camperB}')
    and (r.attempt_no < 3 or d.day_offset = 2)
  returning id, attempt_number, started_at
)
insert into public.waste_sorting_results(attempt_id,final_score,submitted_at)
select id,case attempt_number when 1 then 2500 when 2 then 1000 else 5000 end,
       started_at+interval '32 seconds'
from attempts;`);

assert.equal(
  sql(`select string_agg(best_score::text, ',' order by completed_on)
from public.waste_sorting_daily_best where camper_id='${camperA}'`),
  "2500,2500,2500,5000",
);

async function session(id, role) {
  const response = NextResponse.json({});
  await issueSession(response, { id, role });
  return (
    "lg_passport_session=" + response.cookies.get("lg_passport_session").value
  );
}

function request(path, cookie, body) {
  return new NextRequest(origin + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { origin, cookie, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function expectStatus(response, status) {
  const body = await response.json();
  assert.equal(response.status, status, JSON.stringify(body));
  return body;
}

const admin = await session(adminId, "admin");
const staff = await session(staffId, "admin");
const a = await session(camperA, "camper");
const b = await session(camperB, "camper");
const run = (cookie) =>
  recalculate(request("/api/admin/gear/recalculate", cookie, {}));
const word = (cookie, day, guess) =>
  answer(request("/api/wordle/answer", cookie, { day, answer: guess }));

for (const [day, guess] of [
  [1, "ADMISSION"],
  [2, "SIXSEVEN"],
  [3, "SEE YOU AT CU"],
]) {
  assert.equal(
    (await expectStatus(await word(b, day, guess), 201)).isCorrect,
    true,
  );
}
assert.equal(
  (await expectStatus(await word(a, 3, "SEE YOU AT CU"), 201)).isCorrect,
  true,
);
await expectStatus(
  await bonus(request("/api/wordle/bonus", a, { guess: "ITIM SKIBIDI" })),
  201,
);
await expectStatus(await word(a, 4, "ABCD"), 400);
await expectStatus(await run(staff), 403);
const result = await expectStatus(await run(admin), 200);
assert.deepEqual(result.sources, { wordle: true, wasteSorting: true });
assert.equal(result.changed, 10);
assert.equal((await expectStatus(await run(admin), 200)).changed, 0);

const adminBalances = async () =>
  (
    await expectStatus(
      await readAdmin(request("/api/admin/gear/houses", admin)),
      200,
    )
  ).items;
const ranking = async () =>
  (await expectStatus(await leaderboard(request("/api/leaderboard", a)), 200))
    .houses;
const balance = (rows, id, column) =>
  rows.find((row) => row.houseId === id)?.[column];

const adminsBefore = await adminBalances();
assert.equal(balance(adminsBefore, houseA, "balance"), 57_500);
assert.equal(balance(adminsBefore, houseB, "balance"), 135_000);
assert.equal(balance(await ranking(), houseA, "gear"), 57_500);
assert.equal(
  sql(`select string_agg(source || ':' || source_ref || ':' || amount, ',' order by source,source_ref)
from public.gear_transactions where house_id='${houseA}'`),
  "waste_sorting:day-1:17500,waste_sorting:day-2:17500,waste_sorting:day-3:17500,wordle_daily:day-3:5000",
);
assert.equal(
  sql(`select count(*) from public.gear_transactions
where source_ref='day-4' or source in ('badge','wordle_bonus')`),
  "0",
);

const adjustment = {
  houseId: houseA,
  amount: -2500,
  reason: "IT-206 local QA",
  operationId: crypto.randomUUID(),
};
const deduct = (cookie) =>
  adjust(request("/api/admin/gear/adjustments", cookie, adjustment));
await expectStatus(await deduct(staff), 403);
const { transaction } = await expectStatus(await deduct(admin), 201);
assert.equal(transaction.balanceAfter, 55_000);
await expectStatus(await deduct(admin), 409);
assert.equal(balance(await adminBalances(), houseA, "balance"), 55_000);
await delay(3200);
assert.equal(balance(await ranking(), houseA, "gear"), 55_000);
assert.equal((await expectStatus(await run(admin), 200)).changed, 0);
assert.equal(
  sql(
    `select sum(amount) from public.gear_transactions where house_id='${houseA}'`,
  ),
  "55000",
);
console.log(
  "PASS IT-206: Day 1–3 formulas, 135000 cap, idempotency, write permissions and both balance APIs",
);
