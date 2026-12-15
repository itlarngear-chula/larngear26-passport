import assert from "node:assert/strict";
import { test } from "node:test";

import { ADMIN_PERMISSIONS } from "../src/config/admin-permissions.ts";
import { validateCamperCsv } from "../src/lib/admin/camper-import.ts";
import { CamperApiError, parseCamperPatch } from "../src/lib/admin/campers.ts";
import { parseCsv } from "../scripts/csv.ts";

const id = "6f9139f0-4dc5-448b-871c-a52414fda71f";
const staff = { id, role: "admin", adminRole: "staff" } as const;
const superAdmin = { ...staff, adminRole: "super_admin" } as const;

test("camper edits reject immutable fields and restrict house reassignment", () => {
  assert.throws(
    () => parseCamperPatch({ nickname: "ใหม่", lgId: "LG-NEW" }, superAdmin),
    { code: "VALIDATION_ERROR" },
  );
  assert.throws(() => parseCamperPatch({ houseId: null }, staff), {
    code: "FORBIDDEN",
  });
  assert.deepEqual(
    parseCamperPatch({ nickname: " ใหม่ ", houseId: id }, superAdmin),
    { nickname: "ใหม่", house_id: id },
  );
});

test("staff has preview permission and Super Admin has commit and status permissions", () => {
  assert.ok(ADMIN_PERMISSIONS.staff.includes("campers.import.preview"));
  assert.ok(!ADMIN_PERMISSIONS.staff.includes("campers.import"));
  assert.ok(!ADMIN_PERMISSIONS.staff.includes("campers.onboarding.reset"));
  assert.ok(ADMIN_PERMISSIONS.super_admin.includes("campers.import"));
  assert.ok(ADMIN_PERMISSIONS.super_admin.includes("campers.deactivate"));
});

test("strict CSV supports BOM and Thai data and reports invalid, malformed and duplicate rows", () => {
  const source = [
    "\uFEFFlg_id,nickname,house_name",
    'LG-01,"ชื่อ, ไทย",บ้านทดสอบ',
    "lg-01,duplicate,",
    ",missing id,",
    "LG-02,wrong house,unknown",
    "LG-03,missing column",
    ",,",
    "LG-04,,",
  ].join("\r\n");
  const { rows, errors } = validateCamperCsv(
    parseCsv(source, { strict: true }),
    new Map([["บ้านทดสอบ", id]]),
  );
  assert.deepEqual(
    rows.map(({ lg_id, nickname, house_id }) => [lg_id, nickname, house_id]),
    [
      ["LG-01", "ชื่อ, ไทย", id],
      ["LG-04", null, null],
    ],
  );
  assert.deepEqual(
    errors.map(({ row, field }) => [row, field]),
    [
      [3, "lg_id"],
      [4, "lg_id"],
      [5, "house_name"],
      [6, "columns"],
      [7, "lg_id"],
    ],
  );
  assert.throws(() =>
    parseCsv('lg_id,nickname\nLG-01,"valid"junk', { strict: true }),
  );
});

test("camper patch rejects embedded null characters before reaching PostgreSQL", () => {
  assert.throws(
    () => parseCamperPatch({ nickname: "bad\0value" }, staff),
    CamperApiError,
  );
});
