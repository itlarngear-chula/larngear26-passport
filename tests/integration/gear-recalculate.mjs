import { runWithAfter } from "./next-after.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import { issueSession, authDatabase } from "../../src/lib/auth/session.ts";
import { POST as startWaste } from "../../src/app/api/games/waste-sorting/attempts/route.ts";
import { GET as readSummary } from "../../src/app/api/admin/gear/game-summary/route.ts";
import { POST as submitWaste } from "../../src/app/api/games/waste-sorting/results/route.ts";
import { POST as admin } from "../../src/app/api/admin/gear/recalculate/route.ts";
import { POST as cron } from "../../src/app/api/cron/gear/route.ts";

const dbname = process.env.GEAR_TEST_DATABASE;
assert.match(dbname ?? "", /^codex_gear203_[a-f0-9]{12}$/);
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
      dbname,
      "-v",
      "ON_ERROR_STOP=1",
    ],
    {
      input: statement,
      encoding: "utf8",
    },
  ).trim();
}

const house = "00000000-0000-4000-8000-000000000001";
const camper = "20400000-0000-4000-8000-000000000001";
const origin = "http://localhost:3000";
process.env.GEAR_CRON_SECRET = crypto.randomUUID();
const db = authDatabase();

async function cookie(id, role = "admin") {
  const response = NextResponse.json({});
  await issueSession(response, { role, id });
  return (
    "lg_passport_session=" + response.cookies.get("lg_passport_session").value
  );
}
const superAdmin = await cookie("20300000-0000-4000-8000-000000000001");
const staff = await cookie("20300000-0000-4000-8000-000000000002");
const request = (session) =>
  admin(
    new NextRequest(origin + "/api/admin/gear/recalculate", {
      method: "POST",
      headers: { origin, cookie: session },
    }),
  );
const read = (session) =>
  readSummary(
    new NextRequest(origin + "/api/admin/gear/game-summary", {
      headers: { cookie: session },
    }),
  );
const scheduled = (secret) =>
  cron(
    new Request(origin + "/api/cron/gear", {
      method: "POST",
      headers: { authorization: "Bearer " + secret },
    }),
  );
async function check(response, status = 200) {
  const payload = await response.json();
  assert.equal(response.status, status, JSON.stringify(payload));
  return payload;
}

const houseB = sql(
  `select id from public.houses where id <> '${house}' order by id limit 1`,
);
const houseC = sql(
  `select id from public.houses where id not in ('${house}','${houseB}') order by id limit 1`,
);
const camper2 = "20400000-0000-4000-8000-000000000002";
const camper3 = "20400000-0000-4000-8000-000000000003";
const camper4 = "20400000-0000-4000-8000-000000000004";

function totals(id) {
  return sql(`select a.balance, coalesce(sum(t.amount),0), count(t.id)
    from public.gear_accounts a left join public.gear_transactions t on t.house_id=a.house_id
    where a.house_id='${id}' group by a.balance`);
}

function setTarget(id, source, ref, targetGear, adminId) {
  return db.rpc("set_gear_target", {
    p_house: id,
    p_source: source,
    p_ref: ref,
    p_target: targetGear,
    p_operation: crypto.randomUUID(),
    ...(adminId ? { p_admin: adminId } : {}),
  });
}

const hadWordleView =
  sql("select to_regclass('public.wordle_gear_stats') is not null") === "t";
if (hadWordleView)
  sql(
    "alter view public.wordle_gear_stats rename to test_original_wordle_gear_stats",
  );

await check(await request(""), 401);
await check(await read(""), 401);
const emptySummary = await check(await read(staff));
assert.equal(emptySummary.updatedAt, null);
assert.deepEqual(
  emptySummary.items.find((row) => row.houseId === house).wordle,
  {
    posted: 0,
    calculated: null,
    dailyCorrect: null,
  },
);
await check(await request(staff), 403);
await check(await scheduled("wrong"), 401);
assert.deepEqual(await check(await request(superAdmin)), {
  changed: 0,
  houses: 8,
  sources: { wordle: false, wasteSorting: true },
});
assert.equal(
  sql(
    "select wordle_daily_cap,waste_sorting_cap,mini_game_total_cap,waste_sorting_reference_score,rounding_step,gear_days from public.gear_config",
  ),
  "10000|35000|135000|2000|100|{1,2,3}",
);

sql(`insert into public.campers(id,lg_id,house_id) values
  ('${camper}','GEAR204-1','${house}'),
  ('${camper2}','GEAR204-2','${house}'),
  ('${camper3}','GEAR204-3','${house}'),
  ('${camper4}','GEAR204-4','${houseB}');
insert into public.waste_sorting_attempts(id, camper_id, attempt_number, started_at) values
  ('20400000-0000-4000-8000-000000000011','${camper}',1,'2026-12-21 23:59:30+07'),
  ('20400000-0000-4000-8000-000000000012','${camper}',2,'2026-12-22 23:59:29+07'),
  ('20400000-0000-4000-8000-000000000013','${camper}',3,'2026-12-22 23:59:30+07'),
  ('20400000-0000-4000-8000-000000000021','${camper2}',1,'2026-12-22 10:00:00+07'),
  ('20400000-0000-4000-8000-000000000022','${camper2}',2,'2026-12-22 11:00:00+07'),
  ('20400000-0000-4000-8000-000000000031','${camper3}',1,'2026-12-23 23:59:30+07'),
  ('20400000-0000-4000-8000-000000000032','${camper3}',2,'2026-12-24 23:59:30+07'),
  ('20400000-0000-4000-8000-000000000033','${camper3}',3,'2026-12-21 23:59:29+07'),
  ('20400000-0000-4000-8000-000000000041','${camper4}',1,'2026-12-22 08:00:00+07'),
  ('20400000-0000-4000-8000-000000000042','${camper4}',2,'2026-12-23 23:59:29+07'),
  ('20400000-0000-4000-8000-000000000043','${camper4}',3,'2026-12-24 23:59:29+07');
insert into public.waste_sorting_results(attempt_id, final_score, submitted_at) values
  ('20400000-0000-4000-8000-000000000011',3900,'2026-12-22 00:00:04+07'),
  ('20400000-0000-4000-8000-000000000012',4000,'2026-12-23 00:00:10+07'),
  ('20400000-0000-4000-8000-000000000013',350,'2026-12-23 00:00:15+07'),
  ('20400000-0000-4000-8000-000000000021',1000,'2026-12-22 10:00:33+07'),
  ('20400000-0000-4000-8000-000000000022',2000,'2026-12-22 11:00:29+07'),
  ('20400000-0000-4000-8000-000000000031',5000,'2026-12-24 00:00:02+07'),
  ('20400000-0000-4000-8000-000000000032',5000,'2026-12-25 00:00:02+07'),
  ('20400000-0000-4000-8000-000000000033',5000,'2026-12-22 00:00:02+07'),
  ('20400000-0000-4000-8000-000000000041',4000,'2026-12-22 08:00:32+07'),
  ('20400000-0000-4000-8000-000000000042',2000,'2026-12-24 00:00:02+07'),
  ('20400000-0000-4000-8000-000000000043',2000,'2026-12-25 00:00:02+07');
create table public.wordle_gear_stats(house_id uuid, day integer, correct_campers integer);
insert into public.wordle_gear_stats values
  ('${house}',1,1),('${house}',2,2),('${house}',3,3),('${house}',4,3),
  ('${houseB}',1,1),('${houseB}',2,1),('${houseB}',3,1),('${houseB}',4,1);`);

assert.equal(
  sql(`select string_agg(day || ':' || best_score, ',' order by day)
    from public.waste_sorting_gear_stats where camper_id='${camper}'`),
  "1:4000,2:350",
);
assert.equal(
  sql(
    `select day from public.waste_sorting_gear_stats where camper_id='${camper3}'`,
  ),
  "3",
);
assert.equal(
  sql(
    "select has_table_privilege('anon','public.waste_sorting_gear_stats','select'),has_table_privilege('authenticated','public.waste_sorting_gear_stats','select')",
  ),
  "f|f",
);

const liveSummary = await check(await read(staff));
const liveHouse = liveSummary.items.find((row) => row.houseId === house);
assert.deepEqual(liveHouse.wordle, {
  posted: 0,
  calculated: 20000,
  dailyCorrect: [1, 2, 3],
});
assert.deepEqual(liveHouse.wasteSorting, {
  posted: 0,
  calculated: 31200,
  rawScore: 10350,
});
assert.deepEqual(Object.keys(liveHouse).sort(), [
  "houseId",
  "wasteSorting",
  "wordle",
]);
const concurrent = await Promise.all([
  request(superAdmin),
  scheduled(process.env.GEAR_CRON_SECRET),
]);
const outcomes = await Promise.all(
  concurrent.map((response) => check(response)),
);
assert.equal(
  outcomes.reduce((sum, item) => sum + item.changed, 0),
  12,
);
assert.deepEqual(outcomes[0].sources, { wordle: true, wasteSorting: true });
assert.equal(totals(house), "51200|51200|6");
assert.equal(totals(houseB), "135000|135000|6");
const refreshedSummary = await check(await read(staff));
assert.ok(Date.parse(refreshedSummary.updatedAt));
const creditedHouse = refreshedSummary.items.find(
  (row) => row.houseId === house,
);
assert.equal(creditedHouse.wordle.posted, 20000);
assert.equal(creditedHouse.wasteSorting.posted, 31200);
assert.equal(totals(houseC), "0|0|0");
const entries = sql(
  `select source, source_ref, amount from public.gear_transactions where house_id='${house}' order by source, source_ref`,
);
assert.equal(
  entries.replaceAll("\r", ""),
  "waste_sorting|day-1|17500\nwaste_sorting|day-2|2000\nwaste_sorting|day-3|11700\nwordle_daily|day-1|3300\nwordle_daily|day-2|6700\nwordle_daily|day-3|10000",
);
assert.equal((await check(await request(superAdmin))).changed, 0);
assert.equal(
  (await setTarget(houseB, "waste_sorting", "day-1", 35_100)).error?.message,
  "GEAR_GAME_CAP",
);
for (const [source, ref] of [
  ["waste_sorting", "day-4"],
  ["wordle_daily", "day-4"],
  ["wordle_bonus", "camp"],
  ["badge", "camp"],
]) {
  assert.equal(
    (await setTarget(house, source, ref, 100)).error?.message,
    "GEAR_GAME_DAY_OR_SOURCE",
  );
}

sql(`update public.waste_sorting_results set final_score=1000 where attempt_id='20400000-0000-4000-8000-000000000013';
  drop table public.wordle_gear_stats;`);
const corrected = await check(await request(superAdmin));
assert.deepEqual(corrected.sources, { wordle: false, wasteSorting: true });
assert.equal(corrected.changed, 1);
assert.equal(totals(house), "55000|55000|7");
assert.equal(totals(houseB), "135000|135000|6");
assert.equal((await check(await request(superAdmin))).changed, 0);

// Disable Day 2 for the available source. Temporarily unavailable Wordle is left alone.
sql("update public.gear_config set gear_days=array[1,3]");
assert.equal((await check(await request(superAdmin))).changed, 2);
assert.equal(totals(house), "49200|49200|8");
assert.equal(totals(houseB), "100000|100000|7");
assert.equal(
  (await setTarget(house, "waste_sorting", "day-2", 100)).error?.message,
  "GEAR_GAME_DAY_OR_SOURCE",
);
assert.equal((await check(await request(superAdmin))).changed, 0);
assert.equal(
  sql(
    `select best_score from public.waste_sorting_gear_stats where camper_id='${camper}' and day=2`,
  ),
  "1000",
);

const baseCredit = await setTarget(
  houseB,
  "base_activity",
  "day1-base1",
  10_000,
  "20300000-0000-4000-8000-000000000001",
);
assert.equal(baseCredit.error, null);
assert.equal(totals(houseB), "110000|110000|8");

if (process.env.GEAR_TEST_LEGACY_HOUSE) {
  const previousHouse = process.env.GEAR_TEST_LEGACY_HOUSE;
  assert.equal(
    sql(
      `select count(*) from public.gear_transactions where house_id='${previousHouse}' and source='badge' and amount=100`,
    ),
    "1",
  );
  assert.equal(
    (await setTarget(previousHouse, "wordle_daily", "day-1", 100)).error
      ?.message,
    "GEAR_LEGACY_CREDITS",
  );
  assert.equal(
    (await setTarget(previousHouse, "badge", "camp", 0)).error,
    null,
  );
  assert.equal(
    (await setTarget(previousHouse, "wordle_daily", "day-1", 100)).error,
    null,
  );
  assert.equal(
    sql(
      `select count(*) from public.gear_transactions where house_id='${previousHouse}' and source='badge'`,
    ),
    "2",
  );
  console.log(
    "PASS upgrade preserves legacy rows, blocks double credit and permits explicit reversal",
  );
}
console.log(
  "PASS two houses × three days × two sources, unavailable sources, concurrency, daily limits, config corrections and Super Admin permissions",
);

const rpcCamper = "20400000-0000-4000-8000-000000000005";
const rpcAttempt = "20400000-0000-4000-8000-000000000051";
sql(`insert into public.campers(id,lg_id,house_id) values ('${rpcCamper}','GEAR204-RPC','${houseC}');
insert into public.waste_sorting_attempts(id,camper_id,attempt_number,started_at)
values ('${rpcAttempt}','${rpcCamper}',1,clock_timestamp()-interval '2 minutes');
update public.gear_config set camp_start_date =
  ((attempt.started_at + interval '30 seconds') at time zone 'Asia/Bangkok')::date
from public.waste_sorting_attempts attempt where attempt.id='${rpcAttempt}';`);
const resultCookie = await cookie(rpcCamper, "camper");
const sendResult = () =>
  runWithAfter(() =>
    submitWaste(
      new NextRequest(origin + "/api/games/waste-sorting/results", {
        method: "POST",
        headers: { origin, cookie: resultCookie },
        body: JSON.stringify({ attemptId: rpcAttempt, finalScore: 1000 }),
      }),
    ),
  );
sql(`create function public.test_block_waste_gear() returns trigger language plpgsql
  as $$ begin raise exception 'fixture gear write failure'; end $$;
  create trigger test_block_waste_gear before insert on public.gear_transactions
    for each row when (new.house_id = '${houseC}' and new.source = 'waste_sorting')
    execute function public.test_block_waste_gear();`);
const first = await sendResult();
const firstSave = await check(first.response);
assert.equal(firstSave.finalScore, 1000);
await first.finish();
assert.equal(totals(houseC), "0|0|0");
sql(
  "drop trigger test_block_waste_gear on public.gear_transactions; drop function public.test_block_waste_gear();",
);
const replay = await sendResult();
assert.deepEqual(await check(replay.response), firstSave);
await replay.finish();
assert.equal(totals(houseC), "17500|17500|1");
const repeated = await sendResult();
assert.deepEqual(await check(repeated.response), firstSave);
await repeated.finish();
assert.equal(
  sql(
    `select day, best_score from public.waste_sorting_gear_stats where camper_id='${rpcCamper}'`,
  ),
  "1|1000",
);
assert.equal(totals(houseC), "17500|17500|1");
console.log(
  "PASS saved Waste Sorting result survives failed Gear update; replay retries without double-credit",
);

const startCamper = "20400000-0000-4000-8000-000000000006";
sql(`insert into public.campers(id,lg_id) values ('${startCamper}','GEAR204-CLOSE');
update public.gear_config set camp_start_date = (clock_timestamp() at time zone 'Asia/Bangkok')::date - 2;`);
const camperSession = NextResponse.json({});
await issueSession(camperSession, { role: "camper", id: startCamper });
const camperCookie =
  "lg_passport_session=" +
  camperSession.cookies.get("lg_passport_session").value;
function start() {
  return startWaste(
    new NextRequest(origin + "/api/games/waste-sorting/attempts", {
      method: "POST",
      headers: { origin, cookie: camperCookie },
      body: JSON.stringify({ startRequestId: crypto.randomUUID() }),
    }),
  );
}
assert.equal((await check(await start())).attemptNumber, 1);
sql(`update public.waste_sorting_attempts set started_at = clock_timestamp() - interval '2 minutes'
where camper_id = '${startCamper}';
update public.gear_config set camp_start_date = (clock_timestamp() at time zone 'Asia/Bangkok')::date - 3;`);
assert.equal(
  (await check(await start(), 409)).error.code,
  "WASTE_SORTING_CLOSED",
);
assert.equal(
  sql(
    `select count(*) from public.waste_sorting_attempts where camper_id = '${startCamper}'`,
  ),
  "1",
);
console.log(
  "PASS Waste Sorting starts on Day 3 and rejects new rounds on Day 4",
);
if (hadWordleView)
  sql(
    "alter view public.test_original_wordle_gear_stats rename to wordle_gear_stats",
  );
