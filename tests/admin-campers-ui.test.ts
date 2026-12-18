import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  buildCamperPatchPayload,
  buildCampersExportCsv,
  buildImportErrorReportCsv,
  camperToDraft,
  countCamperDraftChanges,
  escapeCsvCell,
  inspectCsvClientMeta,
  MAX_CSV_BYTES,
  validateCamperDraft,
  validateCsvFileMeta,
} from "@/components/admin/campers/camper-admin-helpers";
import { createMockCampers } from "@/mocks/admin/fixtures";

test("camper draft helpers detect exact dirty count and guard houseId reassignment", () => {
  const camper = createMockCampers(2)[1];
  const draft = camperToDraft(camper);
  assert.equal(countCamperDraftChanges(camper, draft, true), 0);
  assert.deepEqual(buildCamperPatchPayload(camper, draft, true), {});

  const edited = {
    ...draft,
    displayName: "น้องมิวมิว",
    houseId: "10000000-0000-4000-8000-000000000001",
  };
  assert.equal(countCamperDraftChanges(camper, edited, true), 2);
  assert.deepEqual(buildCamperPatchPayload(camper, edited, true), {
    displayName: "น้องมิวมิว",
    houseId: "10000000-0000-4000-8000-000000000001",
  });

  // Without house reassignment permission, houseId is never included in PATCH payload
  assert.equal(countCamperDraftChanges(camper, edited, false), 1);
  assert.deepEqual(buildCamperPatchPayload(camper, edited, false), {
    displayName: "น้องมิวมิว",
  });

  const tooLong = validateCamperDraft({
    ...draft,
    displayName: "ก".repeat(101),
  });
  assert.ok(tooLong.displayName);
});

test("CSV file and header validation rejects wrong extensions, empty/oversized files, and missing lg_id", () => {
  assert.ok(validateCsvFileMeta({ name: "campers.xlsx", size: 500 }));
  assert.ok(validateCsvFileMeta({ name: "empty.csv", size: 0 }));
  assert.ok(validateCsvFileMeta({ name: "huge.csv", size: MAX_CSV_BYTES + 1 }));
  assert.equal(validateCsvFileMeta({ name: "valid.csv", size: 1024 }), null);

  const validMeta = inspectCsvClientMeta(
    "\uFEFFlg_id,first_name,house\r\nLG26-0001,สมชาย,บ้าน 1\r\nLG26-0002,สมหญิง,บ้าน 2",
  );
  assert.equal(validMeta.hasLgId, true);
  assert.equal(validMeta.rowCount, 2);
  assert.equal(validMeta.exceedsRowLimit, false);

  const missingLgId = inspectCsvClientMeta("first_name,house\nสมชาย,บ้าน 1");
  assert.equal(missingLgId.hasLgId, false);
});

test("CSV export and error report neutralize spreadsheet formula injection and include UTF-8 BOM", () => {
  assert.equal(escapeCsvCell("=CMD()"), "'=CMD()");
  assert.equal(escapeCsvCell("+1+2"), "'+1+2");
  assert.equal(escapeCsvCell("-1"), "'-1");
  assert.equal(escapeCsvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(escapeCsvCell('a, "b"'), '"a, ""b"""');

  const errorCsv = buildImportErrorReportCsv([
    { row: 18, field: "house", message: "House was not found." },
  ]);
  assert.ok(errorCsv.startsWith("\uFEFF"));
  assert.ok(errorCsv.includes("ไม่พบชื่อหรือรหัสบ้านที่ระบุในระบบ"));

  const campers = createMockCampers(2);
  const exportCsv = buildCampersExportCsv(
    campers,
    new Map([[campers[0].houseId!, "บ้าน 1"]]),
  );
  assert.ok(exportCsv.startsWith("\uFEFF"));
  assert.ok(exportCsv.includes("LG26-0001"));
});

test("Admin camper components use CSS theme tokens with zero raw hex color values", () => {
  const hexPattern = /#[0-9a-fA-F]{3,8}\b/;
  const dir = join(process.cwd(), "src", "components", "admin", "campers");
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
});
