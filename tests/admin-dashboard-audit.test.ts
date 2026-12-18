import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  buildAuditExportCsv,
  computeDateRangeFromPreset,
  extractAuditDiffs,
} from "@/components/admin/audit/audit-helpers";
import { createMockAuditEntries } from "@/mocks/admin/fixtures";

test("extractAuditDiffs formats before/after values cleanly with Thai labels", () => {
  const entries = createMockAuditEntries();
  const houseChange = entries[0]; // campers.update houseId
  const houseNames = new Map([
    ["10000000-0000-4000-8000-000000000001", "บ้าน 1"],
    ["10000000-0000-4000-8000-000000000004", "บ้าน 4"],
  ]);

  const diffs = extractAuditDiffs(houseChange, houseNames);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].label, "บ้าน");
  assert.equal(diffs[0].before, "บ้าน 1");
  assert.equal(diffs[0].after, "บ้าน 4");

  const deactivateEntry = entries.find((e) => e.action === "campers.deactivate")!;
  const deactivateDiffs = extractAuditDiffs(deactivateEntry);
  assert.equal(deactivateDiffs[0].before, "ใช้งาน");
  assert.equal(deactivateDiffs[0].after, "ปิดบัญชี");
});

test("computeDateRangeFromPreset and buildAuditExportCsv handle presets and UTF-8 BOM", () => {
  const fixedNow = new Date("2026-12-19T00:00:00.000Z");
  assert.deepEqual(computeDateRangeFromPreset("all", fixedNow), {});

  const last7 = computeDateRangeFromPreset("7d", fixedNow);
  assert.equal(last7.to, "2026-12-19T00:00:00.000Z");
  assert.equal(last7.from, "2026-12-12T00:00:00.000Z");

  const csv = buildAuditExportCsv(createMockAuditEntries());
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("campers.deactivate"));
});

test("Admin dashboard and audit components use CSS theme tokens with zero raw hex values", () => {
  const hexPattern = /#[0-9a-fA-F]{3,8}\b/;
  const dirs = [
    join(process.cwd(), "src", "components", "admin", "dashboard"),
    join(process.cwd(), "src", "components", "admin", "audit"),
  ];

  for (const dir of dirs) {
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))
      .map((f) => join(dir, f));
    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8");
      const match = hexPattern.exec(content);
      assert.equal(
        match,
        null,
        `Found raw hex color "${match?.[0]}" in ${filePath}; use var(--admin-*) tokens instead.`,
      );
    }
  }
});
