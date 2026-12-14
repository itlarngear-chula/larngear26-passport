import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  parseHousesSeedCliArgs,
  validateHousesSeedData,
} from "../scripts/seed-houses.ts";

test("data/houses-seed.json passes validation with all 8 houses", () => {
  const raw: unknown = JSON.parse(
    readFileSync(resolve(process.cwd(), "data/houses-seed.json"), "utf8"),
  );
  const result = validateHousesSeedData(raw);
  assert.deepEqual(result.errors, []);
  assert.equal(result.houses.length, 8);
});

test("validateHousesSeedData rejects wrong count, duplicate theme_key, invalid hex color, and over-length fields", () => {
  const result = validateHousesSeedData({
    houses: [
      {
        id: "00000000-0000-4000-8000-000000000001",
        name: "House 1",
        color: "#3F3F95",
        theme_key: "house-1",
        description: "Desc 1",
        motto: "Motto 1",
        image_reference: null,
      },
      {
        id: "00000000-0000-4000-8000-000000000002",
        name: "House 2",
        color: "red",
        theme_key: "house-1",
        description: "",
        motto: "m".repeat(161),
        image_reference: null,
      },
    ],
  });

  assert.ok(result.errors.some((e) => e.includes("Expected exactly 8 houses")));
  assert.ok(result.errors.some((e) => e.includes("invalid hex color")));
  assert.ok(result.errors.some((e) => e.includes("duplicate theme_key")));
  assert.ok(result.errors.some((e) => e.includes("description must be")));
  assert.ok(result.errors.some((e) => e.includes("motto must be")));
});

test("validateHousesSeedData rejects unknown keys and wrong-typed image_reference", () => {
  const result = validateHousesSeedData({
    houses: [
      {
        id: "00000000-0000-4000-8000-000000000001",
        name: "House 1",
        color: "#3F3F95",
        theme_key: "house-1",
        description: "Desc 1",
        motto: "Motto 1",
        image_reference: 12345,
        extra_key: "nope",
      },
    ],
  });

  assert.ok(
    result.errors.some((e) => e.includes("image_reference must be a string")),
  );
  assert.ok(result.errors.some((e) => e.includes('unknown field "extra_key"')));
});

test("parseHousesSeedCliArgs accepts --dry-run and rejects mistyped --dryrun", () => {
  const dry = parseHousesSeedCliArgs(["--dry-run"]);
  assert.equal(dry.ok, true);
  if (dry.ok) assert.equal(dry.value.dryRun, true);

  const typo = parseHousesSeedCliArgs(["--dryrun"]);
  assert.equal(typo.ok, false);
});

test("data/houses-seed.json house IDs match supabase/seed.sql", () => {
  const seedJson = JSON.parse(
    readFileSync(resolve(process.cwd(), "data/houses-seed.json"), "utf8"),
  ) as { houses: Array<{ id: string }> };
  const seedSql = readFileSync(
    resolve(process.cwd(), "supabase/seed.sql"),
    "utf8",
  );

  for (const house of seedJson.houses) {
    assert.ok(
      seedSql.includes(house.id),
      `Expected supabase/seed.sql to contain house ID ${house.id}`,
    );
  }
});
