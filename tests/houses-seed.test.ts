import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateHousesSeedData } from "../scripts/seed-houses.ts";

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
