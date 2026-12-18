import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import { issueSession, authDatabase } from "../../src/lib/auth/session.ts";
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

async function cookie(id) {
  const response = NextResponse.json({});
  await issueSession(response, { role: "admin", id });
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
function totals() {
  return sql(`select a.balance, coalesce(sum(t.amount),0), count(t.id)
    from public.gear_accounts a left join public.gear_transactions t on t.house_id=a.house_id
    where a.house_id='${house}' group by a.balance`);
}
await check(await request(""), 401);
await check(await request(staff), 403);
await check(await scheduled("wrong"), 401);
sql(`insert into public.campers(id,lg_id,house_id) values ('${camper}','GEAR204-1','${house}');
insert into public.waste_sorting_attempts(id,camper_id,attempt_number,started_at) values
 ('20400000-0000-4000-8000-000000000011','${camper}',1,now()-interval '2 min'),
 ('20400000-0000-4000-8000-000000000012','${camper}',2,now()-interval '1 min');
insert into public.waste_sorting_results(attempt_id,final_score) values
 ('20400000-0000-4000-8000-000000000011',60),('20400000-0000-4000-8000-000000000012',100);`);
const first = await check(await request(superAdmin));
assert.deepEqual(first, {
  changed: 1,
  houses: 8,
  sources: { wordle: false, wasteSorting: true, badge: false },
});
assert.equal(totals(), "500|500|1");
const concurrent = await Promise.all([
  request(superAdmin),
  scheduled(process.env.GEAR_CRON_SECRET),
]);
for (const response of concurrent)
  assert.equal((await check(response)).changed, 0);
assert.equal(totals(), "500|500|1");

// Use disposable adapters in the shape consumed by the job.
sql(`create view public.wordle_gear_stats as select '${house}'::uuid house_id, day,
  1 correct_campers, 1 bonus_solvers from generate_series(1,4) day;
create table public.badge_scans(camper_id uuid, booth_id uuid, house_id uuid);
insert into public.badge_scans select '${camper}', md5(i::text)::uuid,'${house}' from generate_series(1,18) i;
insert into public.badge_scans values ('${camper}',md5('1')::uuid,'${house}');
update public.gear_config set waste_sorting_cap=2000, wordle_daily_cap=500;`);
const overlap = await Promise.all([
  request(superAdmin),
  scheduled(process.env.GEAR_CRON_SECRET),
]);
const outcomes = await Promise.all(overlap.map((response) => check(response)));
assert.equal(
  outcomes.reduce((sum, result) => sum + result.changed, 0),
  5,
);
assert.equal(totals(), "3000|3000|6");
assert.deepEqual(outcomes[0].sources, {
  wordle: true,
  wasteSorting: true,
  badge: true,
});
const blocked = await db.rpc("set_gear_target", {
  p_house: house,
  p_source: "badge",
  p_ref: "extra",
  p_target: 10,
  p_operation: crypto.randomUUID(),
});
assert.equal(blocked.error?.message, "GEAR_GAME_CAP");
assert.equal(totals(), "3000|3000|6");
const before = sql(
  `select string_agg(id::text,',' order by id) from public.gear_transactions`,
);
sql(
  "update public.gear_config set wordle_daily_cap=250, waste_sorting_cap=1000, mini_game_total_cap=2500;",
);
assert.equal(totals(), "3000|3000|6");
assert.equal((await check(await request(superAdmin))).changed, 5);
assert.equal(totals(), "2500|2500|11");
assert.equal(
  sql(
    `select count(*) from public.gear_transactions where id = any(string_to_array('${before}',',')::uuid[])`,
  ),
  "6",
);
assert.equal(
  sql(
    "select string_agg(final_score::text,',' order by final_score) from public.waste_sorting_results",
  ),
  "60,100",
);
assert.equal((await check(await request(superAdmin))).changed, 0);
assert.equal(totals(), "2500|2500|11");
console.log(
  "PASS authorized Admin and cron, optional adapters, concurrent and repeated runs, cap, config differences and source preservation",
);

const baseCredit = await db.rpc("set_gear_target", {
  p_house: house,
  p_source: "base_activity",
  p_ref: "day1-base1",
  p_target: 10000,
  p_operation: crypto.randomUUID(),
  p_admin: "20300000-0000-4000-8000-000000000001",
});
assert.equal(baseCredit.error, null);
assert.equal(totals(), "12500|12500|12");
assert.equal((await check(await request(superAdmin))).changed, 0);
assert.equal(totals(), "12500|12500|12");
console.log("PASS Acty credit is independent of the mini-game cap");
