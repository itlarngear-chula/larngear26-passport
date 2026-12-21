import assert from "node:assert/strict";
import test from "node:test";
import { getWordleWordStatus } from "@/components/wordle/admin/wordle-word-status";

const day = {
  isBonus: false,
  opensAt: "2026-12-22T18:00:00+07:00",
  closesAt: "2026-12-22T23:59:00+07:00",
};

test("a daily word is scheduled, open, then closed around its window", () => {
  const at = (iso: string) => getWordleWordStatus(day, Date.parse(iso));

  const before = at("2026-12-22T17:59:59+07:00");
  assert.equal(before.state, "scheduled");
  assert.match(before.detail, /^รอเปิด .*18:00 น\.$/);

  const opening = at("2026-12-22T18:00:00+07:00");
  assert.equal(opening.state, "open");
  assert.match(opening.detail, /ปิด .*23:59 น\.$/);

  // Closing time is exclusive, as in the camper API.
  assert.equal(at("2026-12-22T23:59:00+07:00").state, "closed");
});

test("the bonus word follows Day 3, and a word without times is not live", () => {
  assert.equal(
    getWordleWordStatus({
      ...day,
      isBonus: true,
      opensAt: null,
      closesAt: null,
    }).state,
    "bonus",
  );
  assert.equal(getWordleWordStatus({ ...day, opensAt: null }).state, "closed");
});
