import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { parseGearCsv } from "../src/lib/gear/csv";
const fixture = readFileSync(
  new URL("./fixtures/gear/acty-sheet1-example-first.csv", import.meta.url),
  "utf8",
);
const { houses } = JSON.parse(
  readFileSync(new URL("../data/houses-seed.json", import.meta.url), "utf8"),
);
test("Acty CSV accepts a single formatted group score and keeps blank bases and provisional Day 2 pending", () => {
  const sheet = fixture.split(/\r?\n/).map((r) => r.split(","));
  sheet[3][2] = "";
  sheet[4][2] = '"7,500"';
  sheet[3][4] = "";
  sheet[4][4] = "";
  sheet[3][3] = "0";
  sheet[4][3] = "0";
  sheet[23][2] = "";
  sheet[8][0] = "บาหมี่ี่";
  sheet[10][0] = "บานาน่่า";
  const r = parseGearCsv(sheet.map((c) => c.join(",")).join("\r\n"), houses);
  assert.deepEqual(r.errors, []);
  assert.equal(r.pending.length, 2);
  assert.equal(r.rows.length, 31);
  assert.equal(
    r.rows.find((t) => t.row === 4 && t.base === "day1-base1")?.targetGear,
    7500,
  );
  assert.ok(!r.rows.some((t) => t.row === 4 && t.base === "day1-base3"));
  assert.equal(
    r.rows.find((t) => t.row === 4 && t.base === "day1-base2")?.targetGear,
    0,
  );
  assert.ok(!r.rows.some((t) => t.base === "day2-ranking"));
});
test("duplicate normalized keys, malformed CSV, negative targets and unknown houses are reported", () => {
  const result = parseGearCsv(
    "base,house,gear\ntest,บาซิล,0\ntest,บาซิล,10\nnext,unknown,2\nthird,บาซิล,-1",
    houses,
  );
  assert.equal(result.rows.length, 1);
  assert.equal(result.errors.length, 3);
  assert.equal(
    parseGearCsv('base,house,gear\ntest,"bad', houses).errors.length,
    1,
  );
});
