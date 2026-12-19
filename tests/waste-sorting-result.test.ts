import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getFailedSaveStatus,
  getResultMessage,
} from "@/components/waste-sorting/result-save";

test("a lost connection or a server error can be tried again", () => {
  for (const code of [
    "NETWORK_ERROR",
    "INTERNAL_ERROR",
    "ATTEMPT_IN_PROGRESS",
    "SESSION_EXPIRED",
  ] as const)
    assert.equal(getFailedSaveStatus({ code }), "failed", code);
});

test("a result the server will never accept is not tried again", () => {
  for (const code of [
    "VALIDATION_ERROR",
    "ATTEMPT_NOT_FOUND",
    "RESULT_CONFLICT",
    "WASTE_SORTING_CLOSED",
  ] as const)
    assert.equal(getFailedSaveStatus({ code }), "refused", code);
});

test("the message tells about the score first, then about the plays", () => {
  const saved = {
    saveStatus: "saved",
    hasConflict: false,
    playsLeft: 2,
    isClosed: false,
  } as const;
  assert.equal(getResultMessage(saved), null);

  const noPlays = { ...saved, playsLeft: 0 };
  assert.match(getResultMessage(noPlays)!, /พรุ่งนี้/);
  // After Day 3 there is no tomorrow.
  const closed = getResultMessage({ ...noPlays, isClosed: true });
  assert.match(closed!, /เกมปิดแล้ว/);
  assert.doesNotMatch(closed!, /พรุ่งนี้/);

  assert.match(
    getResultMessage({ ...noPlays, saveStatus: "saving" })!,
    /กำลังบันทึก/,
  );
  for (const saveStatus of ["failed", "refused"] as const)
    assert.match(getResultMessage({ ...noPlays, saveStatus })!, /ไม่สำเร็จ/);
  assert.match(
    getResultMessage({ ...saved, saveStatus: "refused", hasConflict: true })!,
    /บันทึกไว้แล้ว/,
  );
});
