import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  fitText,
  getCardName,
  getPassportNo,
  sortStamps,
} from "@/components/profile/share/share-card";

// Every character is as wide as half the font size.
const measure = (text: string, size: number) => (text.length * size) / 2;

test("stamps stay in booth order when the API sends earned ones first", () => {
  const badges = [{ number: 7 }, { number: 1 }, { number: 18 }, { number: 2 }];
  assert.deepEqual(
    sortStamps(badges).map((badge) => badge.number),
    [1, 2, 7, 18],
  );
  assert.equal(badges[0].number, 7, "the query data is not changed");
});

test("a camper always gets the same eight-digit passport number", () => {
  const id = "3f2b8c1e-7a4d-4e21-9b60-5d1c7e90a4f3";
  assert.equal(getPassportNo(id), "83876083");
  assert.notEqual(
    getPassportNo(id),
    getPassportNo("3f2b8c1e-7a4d-4e21-9b60-5d1c7e90a4f4"),
  );
});

test("the passport number has eight digits for any id", () => {
  for (const end of ["000000000000", "ffffffffffff", "0000055d4a7f"])
    assert.match(
      getPassportNo(`00000000-0000-4000-8000-${end}`),
      /^[1-9]\d{7}$/,
      end,
    );
});

test("the card never uses the LG ID as the name", () => {
  const camper = {
    displayName: "น้องเกียร์",
    nickname: "เกียร์",
    lgId: "LG26-001",
  };
  const name = (patch: Partial<typeof camper> | { displayName: null }) =>
    getCardName({ ...camper, ...patch }, "482913");
  assert.equal(name({}), "น้องเกียร์");
  assert.equal(name({ displayName: null }), "เกียร์");
  assert.equal(name({ displayName: "lg26-001 " }), "482913");
  assert.equal(
    getCardName({ ...camper, displayName: null, nickname: null }, "482913"),
    "482913",
  );
});

test("text that fits keeps its size", () => {
  assert.deepEqual(fitText("abcd", 100, 18, 12, measure), {
    text: "abcd",
    size: 18,
  });
});

test("long text shrinks first", () => {
  assert.deepEqual(fitText("a".repeat(20), 150, 18, 12, measure), {
    text: "a".repeat(20),
    size: 15,
  });
});

test("text that is still too long is cut with …", () => {
  const fitted = fitText("a".repeat(50), 120, 18, 12, measure);
  assert.equal(fitted.size, 12);
  assert.equal(fitted.text, `${"a".repeat(19)}…`);
});

test("cutting never separates a Thai letter from its marks", () => {
  // "ที่" is one letter with two marks.
  const fitted = fitText("ที่ที่ที่ที่", 30, 10, 10, measure);
  assert.equal(fitted.text, "ที่…");
});

test("the card pictures exist", () => {
  for (const name of ["background", "paper", "logo", "stamp"])
    assert.ok(existsSync(`public/images/profile/share/${name}.webp`), name);
  for (const name of ["scan", "scan-star"])
    assert.ok(existsSync(`public/images/profile/${name}.webp`), name);
});
