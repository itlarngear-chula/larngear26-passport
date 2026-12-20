import assert from "node:assert/strict";
import test from "node:test";
import {
  formatBangkokTimeLabel,
  formatSpacedWordlePreview,
  getBonusButtonLabel,
  getDailyStartButtonLabel,
  getVisibleWordleDays,
  resolveInitialWordleDay,
  shouldRefetchWordleStatus,
} from "@/components/wordle/screens/wordle-flow-helpers";
import { WordleApiError } from "@/types/wordle";
import {
  MOCK_WORDLE_STATUS_BONUS_SOLVED,
  MOCK_WORDLE_STATUS_LOCKED,
  MOCK_WORDLE_STATUS_OPEN,
} from "@/mocks/wordle/fixtures";

test("resolveInitialWordleDay selects current/open day cleanly and excludes Day 4", () => {
  assert.equal(resolveInitialWordleDay(MOCK_WORDLE_STATUS_OPEN), 3);
  assert.equal(resolveInitialWordleDay(MOCK_WORDLE_STATUS_LOCKED), 1);
  assert.equal(resolveInitialWordleDay(MOCK_WORDLE_STATUS_BONUS_SOLVED), 3);
  assert.deepEqual(
    getVisibleWordleDays(MOCK_WORDLE_STATUS_OPEN.days).map((d) => d.day),
    [1, 2, 3],
  );
});

test("start and bonus CTA labels reflect locked, open, answered, closed, and solved states", () => {
  assert.equal(
    getDailyStartButtonLabel(MOCK_WORDLE_STATUS_OPEN.days[2]),
    "เริ่มเกม (1/1)",
  );
  assert.equal(
    getDailyStartButtonLabel(MOCK_WORDLE_STATUS_OPEN.days[0]),
    "ดูผลวันนี้ (0/1)",
  );
  assert.equal(
    getDailyStartButtonLabel(MOCK_WORDLE_STATUS_LOCKED.days[0]),
    "ยังไม่เปิด (0/1)",
  );
  assert.equal(getBonusButtonLabel("locked"), "Bonus (ล็อก)");
  assert.equal(getBonusButtonLabel("unlocked"), "Bonus (เล่นเลย)");
  assert.equal(getBonusButtonLabel("solved"), "Bonus (ผ่านแล้ว)");
});

test("formatSpacedWordlePreview and formatBangkokTimeLabel format confirmation and Bangkok time", () => {
  assert.equal(
    formatSpacedWordlePreview("SEEYOUATCU", [3, 3, 2, 2]),
    "SEE YOU AT CU",
  );
  assert.equal(
    formatSpacedWordlePreview("ITIMSKIBIDI", [4, 7]),
    "ITIM SKIBIDI",
  );
  assert.equal(formatBangkokTimeLabel("2026-12-19T18:00:00+07:00"), "18:00 น.");
  assert.equal(formatBangkokTimeLabel("2026-12-19T23:59:00+07:00"), "23:59 น.");
  assert.equal(formatBangkokTimeLabel("2026-12-19T00:05:00+07:00"), "00:05 น.");
  assert.equal(formatBangkokTimeLabel("invalid"), "18:00 น.");
});

test("shouldRefetchWordleStatus refetches only when the cached status is stale", () => {
  for (const code of [
    "NOT_OPEN_YET",
    "ALREADY_ANSWERED",
    "CLOSED",
    "BONUS_LOCKED",
  ] as const) {
    assert.equal(
      shouldRefetchWordleStatus(new WordleApiError(code, 409)),
      true,
    );
  }
  for (const code of [
    "RATE_LIMITED",
    "INVALID_LENGTH",
    "WORD_ALREADY_ANSWERED",
    "INTERNAL_ERROR",
  ] as const) {
    assert.equal(
      shouldRefetchWordleStatus(new WordleApiError(code, 400)),
      false,
    );
  }
  assert.equal(shouldRefetchWordleStatus(new Error("network")), false);
  assert.equal(shouldRefetchWordleStatus(null), false);
});
