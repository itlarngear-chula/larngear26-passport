import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseSeedCliArgs, validateFaqSeedData } from "../scripts/seed-faq.ts";

test("data/faq-seed.json passes validation cleanly", () => {
  const raw: unknown = JSON.parse(
    readFileSync(resolve(process.cwd(), "data/faq-seed.json"), "utf8"),
  );
  const result = validateFaqSeedData(raw);
  assert.deepEqual(result.errors, []);
  assert.ok(result.categories.length >= 5);
  assert.ok(result.faqs.length >= 5);
});

test("validateFaqSeedData rejects duplicate categories, unknown category_id, and over-length values", () => {
  const result = validateFaqSeedData({
    categories: [
      {
        id: "10000000-0000-4000-8000-000000000001",
        name: "ก่อนเข้าค่าย",
        sort_order: 1,
      },
      {
        id: "10000000-0000-4000-8000-000000000002",
        name: " ก่อนเข้าค่าย ",
        sort_order: 2,
      },
    ],
    faqs: [
      {
        id: "20000000-0000-4000-8000-000000000001",
        category_id: "10000000-0000-4000-8000-000000000099",
        question: "   ",
        answer: "a".repeat(5001),
        sort_order: 1,
        is_published: true,
      },
    ],
  });

  assert.ok(
    result.errors.some((e) => e.includes("duplicate category name")),
    `expected duplicate category error, got: ${result.errors.join("; ")}`,
  );
  assert.ok(
    result.errors.some((e) => e.includes("unknown category_id")),
    `expected unknown category_id error, got: ${result.errors.join("; ")}`,
  );
  assert.ok(
    result.errors.some((e) => e.includes("question must not be empty")),
    `expected empty question error, got: ${result.errors.join("; ")}`,
  );
  assert.ok(
    result.errors.some((e) => e.includes("answer exceeds 5000")),
    `expected answer length error, got: ${result.errors.join("; ")}`,
  );
});

test("parseSeedCliArgs accepts --dry-run and rejects unknown flags like --dryrun", () => {
  const dry = parseSeedCliArgs(["--dry-run"]);
  assert.equal(dry.ok, true);
  if (dry.ok) {
    assert.equal(dry.value.dryRun, true);
    assert.equal(dry.value.help, false);
  }

  const mistyped = parseSeedCliArgs(["--dryrun"]);
  assert.equal(mistyped.ok, false);
  if (!mistyped.ok) {
    assert.match(mistyped.error, /Unknown flag/);
  }

  const extraArg = parseSeedCliArgs(["a.json", "b.json"]);
  assert.equal(extraArg.ok, false);
});
