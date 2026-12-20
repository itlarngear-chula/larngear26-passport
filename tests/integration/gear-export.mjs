/* Run against a disposable, seeded Supabase local database. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import { parseCsvRecords } from "../../scripts/csv.ts";
import { GET as exportCsv } from "../../src/app/api/admin/gear/export/route.ts";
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

const admin = "20300000-0000-4000-8000-000000000001";
const staff = "20300000-0000-4000-8000-000000000002";
const camper = "20300000-0000-4000-8000-000000000003";
const house = "00000000-0000-4000-8000-000000000001";

assert.equal(sql("select count(*) from public.gear_transactions"), "0");
sql(`insert into public.campers(id,lg_id,house_id) values ('${camper}','TEST-EXPORT','${house}');
insert into public.houses(id,name) values ('20300000-0000-4000-8000-000000000004','=Export, "quoted"');

select public.set_gear_target('${house}', 'base_activity', 'day1-base1', 10000, gen_random_uuid(), '${admin}');
select public.set_gear_target('${house}', 'base_activity', 'day1-base1', 7500, gen_random_uuid(), '${admin}');
select public.set_gear_target('${house}', 'base_activity', 'day2-ranking', 9000, gen_random_uuid(), '${admin}');
select public.set_gear_target('${house}', 'base_activity', 'legacy-base', 1000, gen_random_uuid(), '${admin}');

select public.set_gear_target('${house}', 'waste_sorting', 'day-' || d, 1100 * d, gen_random_uuid())
from generate_series(1, 3) d;
select public.set_gear_target('${house}', 'wordle_daily', 'day-' || d, 1100 * (d + 3), gen_random_uuid())
from generate_series(1, 3) d;

select public.apply_gear_transaction('${house}', gen_random_uuid(), -700, 'manual', 'day2-fixture', '${admin}', 'Boundary before midnight');
select public.apply_gear_transaction('${house}', gen_random_uuid(), -300, 'manual', 'day3-fixture', '${admin}', 'Boundary at midnight');
update public.gear_transactions set created_at = '2026-12-23 23:59:59+07' where source_ref = 'day2-fixture';
update public.gear_transactions set created_at = '2026-12-24 00:00:00+07' where source_ref = 'day3-fixture';`);

async function session(id, role = "admin") {
  const response = NextResponse.json({});
  await issueSession(response, { id, role });
  return (
    "lg_passport_session=" + response.cookies.get("lg_passport_session").value
  );
}

function request(query, cookie = "") {
  return exportCsv(
    new NextRequest("http://localhost:3000/api/admin/gear/export" + query, {
      headers: { cookie },
    }),
  );
}

const staffCookie = await session(staff);
const adminCookie = await session(admin);
assert.equal((await request("")).status, 401);
assert.equal((await request("", await session(camper, "camper"))).status, 403);
assert.equal((await request("?period=day3", adminCookie)).status, 400);
assert.equal(
  (await request("?period=all&period=day1-2", adminCookie)).status,
  400,
);
assert.equal(
  sql(`select has_function_privilege('anon','public.gear_acty_export(boolean)','execute'),
  has_function_privilege('authenticated','public.gear_acty_export(boolean)','execute'),
  has_function_privilege('service_role','public.gear_acty_export(boolean)','execute')`),
  "f|f|t",
);

const houseName = sql(`select name from public.houses where id='${house}'`);
async function downloaded(period, cookie) {
  const response = await request("?period=" + period, cookie);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(
    response.headers.get("content-disposition"),
    `attachment; filename="lg26-gear-${period}.csv"`,
  );
  assert.match(response.headers.get("content-type"), /^text\/csv/);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.deepEqual(Array.from(bytes.slice(0, 3)), [239, 187, 191]);
  const [header, ...rows] = parseCsvRecords(
    new TextDecoder().decode(bytes),
    true,
  );
  assert.equal(
    rows.length,
    Number(sql("select count(*) from public.gear_accounts")),
  );
  const objects = rows.map(({ fields }) => {
    assert.equal(fields.length, header.fields.length);
    return Object.fromEntries(
      header.fields.map((key, index) => [key, fields[index]]),
    );
  });
  assert.equal(
    objects.find((row) => row.house === `'=Export, "quoted"`).total,
    "0",
  );
  return objects.find((row) => row.house === houseName);
}

const all = await downloaded("all", adminCookie);
assert.deepEqual(all, {
  house: houseName,
  base_activity: "17500",
  waste_sorting_day_1: "1100",
  waste_sorting_day_2: "2200",
  waste_sorting_day_3: "3300",
  wordle_daily_day_1: "4400",
  wordle_daily_day_2: "5500",
  wordle_daily_day_3: "6600",
  manual: "-1000",
  wordle_bonus: "0",
  badge: "0",
  other: "0",
  total: "39600",
});
assert.equal(
  sql(`select sum(amount), (select balance from public.gear_accounts where house_id='${house}')
from public.gear_transactions where house_id='${house}'`),
  "39600|39600",
);

const early = await downloaded("day1-2", staffCookie);
assert.deepEqual(early, {
  house: houseName,
  base_activity: "16500",
  waste_sorting_day_1: "1100",
  waste_sorting_day_2: "2200",
  wordle_daily_day_1: "4400",
  wordle_daily_day_2: "5500",
  manual: "-700",
  total: "29000",
});
assert.equal(
  sql(`select sum(amount) from public.gear_transactions
where house_id='${house}' and source_ref in
('day1-base1','day2-ranking','day-1','day-2','day2-fixture')`),
  "29000",
);

console.log(
  "PASS Gear CSV: Day 1–2 29000, all days 39600, permissions, zero houses, signed totals and CSV-safe names",
);
