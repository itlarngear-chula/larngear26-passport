import assert from "node:assert/strict";
import test from "node:test";
import {
  fromBangkokDateTimeLocal,
  toBangkokDateTimeLocal,
  validateAdminWordleDraft,
} from "@/components/wordle/admin/wordle-admin-validation";

test("Bangkok datetime helpers convert cleanly between ISO +07:00 and datetime-local", () => {
  const local = toBangkokDateTimeLocal("2026-12-19T18:00:00+07:00");
  assert.equal(local, "2026-12-19T18:00");
  assert.equal(fromBangkokDateTimeLocal(local), "2026-12-19T18:00:00+07:00");
  assert.equal(toBangkokDateTimeLocal(null), "");
  assert.equal(fromBangkokDateTimeLocal("invalid"), null);
});

test("validateAdminWordleDraft accepts valid multi-word answers and rejects invalid inputs", () => {
  const valid = validateAdminWordleDraft(
    {
      answer: "  see   you at cu ",
      hint: "คำสัญญาสุดท้ายก่อนกลับบ้าน",
      opensAtLocal: "2026-12-22T18:00",
      closesAtLocal: "2026-12-22T23:59",
    },
    false,
  );
  assert.deepEqual(valid.errors, {});
  assert.equal(valid.normalizedAnswer, "SEE YOU AT CU");
  assert.deepEqual(valid.pattern, [3, 3, 2, 2]);
  assert.equal(valid.totalLetters, 10);

  // Rejects non-A-Z characters (Thai / digits)
  const badChars = validateAdminWordleDraft(
    {
      answer: "WORD123",
      hint: "คำใบ้",
      opensAtLocal: "2026-12-22T18:00",
      closesAtLocal: "2026-12-22T23:59",
    },
    false,
  );
  assert.ok(badChars.errors.answer);

  // Rejects >32 letters
  const tooLong = validateAdminWordleDraft(
    {
      answer: "A".repeat(33),
      hint: "คำใบ้",
      opensAtLocal: "",
      closesAtLocal: "",
    },
    true,
  );
  assert.ok(tooLong.errors.answer);
  assert.equal(tooLong.errors.opensAtLocal, undefined);

  // Rejects single word >11 letters, accepts 11-letter word and 32-letter multi-word
  const tooLongWord = validateAdminWordleDraft(
    {
      answer: "ENGINEERINGG",
      hint: "คำใบ้",
      opensAtLocal: "",
      closesAtLocal: "",
    },
    true,
  );
  assert.ok(tooLongWord.errors.answer?.includes("11"));

  const maxSingleWord = validateAdminWordleDraft(
    {
      answer: "ENGINEERING",
      hint: "คำใบ้",
      opensAtLocal: "",
      closesAtLocal: "",
    },
    true,
  );
  assert.deepEqual(maxSingleWord.errors, {});

  const maxMultiWord = validateAdminWordleDraft(
    {
      answer: "AAAAAAAA BBBBBBBB CCCCCCCC DDDDDDDD",
      hint: "คำใบ้",
      opensAtLocal: "",
      closesAtLocal: "",
    },
    true,
  );
  assert.deepEqual(maxMultiWord.errors, {});
  assert.equal(maxMultiWord.totalLetters, 32);

  // Rejects blank hint and inverted schedule window
  const badSchedule = validateAdminWordleDraft(
    {
      answer: "NIAOKAI",
      hint: "   ",
      opensAtLocal: "2026-12-21T23:59",
      closesAtLocal: "2026-12-21T18:00",
    },
    false,
  );
  assert.ok(badSchedule.errors.hint);
  assert.ok(badSchedule.errors.closesAtLocal);
});
