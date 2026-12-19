import assert from "node:assert/strict";
import test from "node:test";
import {
  extractBadgeQrToken,
  formatBadgeThaiDate,
  formatBadgeThaiDateTime,
  getPreviewBadges,
  normalizeTypedBoothCode,
  splitEarnedAndUnearned,
} from "@/components/badges/badge-format";
import {
  MOCK_BADGES_EMPTY,
  MOCK_BADGES_FULL,
  MOCK_BADGES_PARTIAL,
} from "@/mocks/badges/fixtures";

test("formatBadgeThaiDate and formatBadgeThaiDateTime format Buddhist Era in Asia/Bangkok", () => {
  // 2026-12-22T07:32:00.000Z = 22 Dec 2569 14:32 Asia/Bangkok
  const dateStr = formatBadgeThaiDate("2026-12-22T07:32:00.000Z");
  assert.ok(dateStr.includes("22"), `Expected day 22 in "${dateStr}"`);
  assert.ok(dateStr.includes("2569"), `Expected BE year 2569 in "${dateStr}"`);

  const dateTimeStr = formatBadgeThaiDateTime("2026-12-22T07:32:00.000Z");
  assert.ok(dateTimeStr.includes("2569"));
  assert.ok(dateTimeStr.includes("14:32"));

  // Safe fallback on null / invalid dates
  assert.equal(formatBadgeThaiDate(null), "");
  assert.equal(formatBadgeThaiDate("not-a-date"), "");
  assert.equal(formatBadgeThaiDateTime(undefined), "");
});

test("splitEarnedAndUnearned always sums to 18 and preserves ordering", () => {
  for (const fixture of [
    MOCK_BADGES_EMPTY,
    MOCK_BADGES_PARTIAL,
    MOCK_BADGES_FULL,
  ]) {
    const { earned, unearned } = splitEarnedAndUnearned(fixture.badges);
    assert.equal(earned.length + unearned.length, 18);
    assert.equal(earned.length, fixture.earnedCount);

    // Unearned must be sorted in ascending booth number order
    for (let i = 1; i < unearned.length; i += 1) {
      assert.ok(unearned[i - 1].number < unearned[i].number);
    }
  }
});

test("getPreviewBadges returns 6 badges with earned first then unearned", () => {
  const preview = getPreviewBadges(MOCK_BADGES_PARTIAL.badges, 6);
  assert.equal(preview.length, 6);
  assert.equal(
    preview.every((b) => b.earned),
    true,
  );

  const emptyPreview = getPreviewBadges(MOCK_BADGES_EMPTY.badges, 6);
  assert.equal(emptyPreview.length, 6);
  assert.deepEqual(
    emptyPreview.map((b) => b.number),
    [1, 2, 3, 4, 5, 6],
  );
});

test("normalizeTypedBoothCode strips spaces/hyphens and uppercases", () => {
  assert.equal(normalizeTypedBoothCode(" ice - 7k2q "), "ICE7K2Q");
  assert.equal(normalizeTypedBoothCode("cp2k 7m9x"), "CP2K7M9X");
});

test("extractBadgeQrToken parses deep-link scan URLs and preserves raw tokens", () => {
  assert.equal(
    extractBadgeQrToken(
      "https://passport.larngear.org/badges/scan?token=tok_abc%2B123",
    ),
    "tok_abc+123",
  );
  assert.equal(
    extractBadgeQrToken("http://localhost:3000/badges/scan/?token=tok_local"),
    "tok_local",
  );
  assert.equal(extractBadgeQrToken("  raw_qr_token_01  "), "raw_qr_token_01");
  assert.equal(
    extractBadgeQrToken("https://example.com/other?token=ignore"),
    "https://example.com/other?token=ignore",
  );
  assert.equal(extractBadgeQrToken("   "), "");
});
