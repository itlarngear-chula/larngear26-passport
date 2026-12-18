import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  DEFAULT_TOAST_DURATION_MS,
  getVisiblePageNumbers,
  isTypedConfirmationMatch,
  resolveToastDurationMs,
  toNotifyPayload,
  validateDialogReason,
} from "@/components/admin/ui/admin-ui-helpers";

test("resolveToastDurationMs keeps errors sticky (0ms) and auto-dismisses others", () => {
  assert.equal(resolveToastDurationMs("success"), DEFAULT_TOAST_DURATION_MS.success);
  assert.equal(resolveToastDurationMs("error"), 0);
  assert.equal(resolveToastDurationMs("warning"), 6000);
  assert.equal(resolveToastDurationMs("success", 2500), 2500);
  assert.equal(resolveToastDurationMs("success", 0), 0);
  assert.equal(resolveToastDurationMs("success", -100), 5000);
  assert.equal(resolveToastDurationMs("error", Number.NaN), 0);
});

test("toNotifyPayload adapts legacy [03]-[06] onNotify notices", () => {
  assert.deepEqual(
    toNotifyPayload({ type: "success", message: "บันทึกข้อมูลแล้ว" }),
    { type: "success", title: "บันทึกข้อมูลแล้ว" },
  );
  assert.deepEqual(
    toNotifyPayload({ type: "error", message: "ลบไม่สำเร็จ" }),
    { type: "error", title: "ลบไม่สำเร็จ" },
  );
});

test("isTypedConfirmationMatch requires exact match unless caseInsensitive is set", () => {
  assert.equal(isTypedConfirmationMatch("", undefined), true);
  assert.equal(isTypedConfirmationMatch("LG26-0002", "LG26-0002"), true);
  assert.equal(isTypedConfirmationMatch("  LG26-0002  ", "LG26-0002"), true);
  assert.equal(isTypedConfirmationMatch("lg26-0002", "LG26-0002"), false);
  assert.equal(isTypedConfirmationMatch("lg26-0002", "LG26-0002", true), true);
  assert.equal(isTypedConfirmationMatch("LG26-0001", "LG26-0002"), false);
});

test("validateDialogReason validates required and maxLength constraints", () => {
  assert.equal(validateDialogReason("", { required: false }), null);
  assert.ok(validateDialogReason("   ", { required: true }));
  assert.equal(
    validateDialogReason("ผู้ปกครองแจ้งถอนตัว", { required: true }),
    null,
  );
  assert.ok(
    validateDialogReason("ก".repeat(501), { required: true, maxLength: 500 }),
  );
});

test("getVisiblePageNumbers handles small and 2,000-row (200-page) pagination cleanly", () => {
  assert.deepEqual(getVisiblePageNumbers(1, 1), [1]);
  assert.deepEqual(getVisiblePageNumbers(2, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(getVisiblePageNumbers(1, 200), [1, 2, "ellipsis", 200]);
  assert.deepEqual(getVisiblePageNumbers(100, 200), [
    1,
    "ellipsis",
    99,
    100,
    101,
    "ellipsis",
    200,
  ]);
  assert.deepEqual(getVisiblePageNumbers(200, 200), [1, "ellipsis", 199, 200]);
});

test("Admin UI kit components use CSS theme tokens with zero raw hex color values", () => {
  const hexPattern = /#[0-9a-fA-F]{3,8}\b/;
  const uiDir = join(process.cwd(), "src", "components", "admin", "ui");
  const files = readdirSync(uiDir)
    .filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))
    .map((f) => join(uiDir, f));
  files.push(
    join(process.cwd(), "src", "components", "providers", "NotifyProvider.tsx"),
  );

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
