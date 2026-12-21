import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  forgetUnsavedResult,
  getFailedSaveStatus,
  getResultMessage,
  keepUnsavedResult,
  readUnsavedResult,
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
  const plays = { left: 2, isClosed: false, isPending: false, isError: false };
  const saved = { saveStatus: "saved", hasConflict: false, plays } as const;
  assert.equal(getResultMessage(saved), null);

  const noPlays = { ...saved, plays: { ...plays, left: 0 } };
  assert.match(getResultMessage(noPlays)!, /พรุ่งนี้/);
  // After Day 3 there is no tomorrow.
  const closed = getResultMessage({
    ...saved,
    plays: { ...plays, left: 0, isClosed: true },
  });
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

test("plays that are not loaded are not shown as used up", () => {
  const plays = { left: 0, isClosed: false, isPending: false, isError: false };
  const saved = { saveStatus: "saved", hasConflict: false } as const;
  assert.equal(
    getResultMessage({ ...saved, plays: { ...plays, isPending: true } }),
    null,
  );
  assert.match(
    getResultMessage({ ...saved, plays: { ...plays, isError: true } })!,
    /โหลดข้อมูลไม่สำเร็จ/,
  );
});

// ---- The unsaved score on the device ----

const RESULT = { attemptId: "attempt-1", finalScore: 750 };

function useFakeStorage(t: TestContext) {
  const items = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  return items;
}

test("an unsaved score is kept for its own camper until it is forgotten", (t) => {
  useFakeStorage(t);
  assert.equal(readUnsavedResult("camper-a"), null);

  keepUnsavedResult("camper-a", RESULT);
  assert.deepEqual(readUnsavedResult("camper-a"), RESULT);
  assert.equal(readUnsavedResult("camper-b"), null);

  forgetUnsavedResult("camper-b");
  assert.deepEqual(readUnsavedResult("camper-a"), RESULT);
  forgetUnsavedResult("camper-a");
  assert.equal(readUnsavedResult("camper-a"), null);
});

test("broken data on the device is ignored", (t) => {
  const items = useFakeStorage(t);
  keepUnsavedResult("camper-a", RESULT);
  const [key] = items.keys();
  for (const value of ["{", "null", "3", "{}", '{"attemptId":"a"}']) {
    items.set(key!, value);
    assert.equal(readUnsavedResult("camper-a"), null, value);
  }
});
