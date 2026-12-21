import assert from "node:assert/strict";
import test from "node:test";
import { shouldRetryBadgeQuery } from "@/hooks/useBadges";
import { getMyBadges, resolveBadgesApiUrl, scanBadge } from "@/lib/api/badges";
import {
  MOCK_ADMIN_BADGE_SUMMARY,
  MOCK_ADMIN_BOOTHS,
  MOCK_BADGES_EMPTY,
  MOCK_BADGES_FULL,
  MOCK_BADGES_PARTIAL,
  MOCK_SCAN_RESULT_FIXTURES,
} from "@/mocks/badges/fixtures";
import {
  isBadgesMockFlag,
  mockBadgesApi,
  resetMockBadgesState,
} from "@/mocks/badges/mock";
import {
  BadgeApiError,
  getBadgeErrorMessage,
  getBadgeScanStatusMessage,
} from "@/types/badges";

test("isBadgesMockFlag and resolveBadgesApiUrl handle env values safely", () => {
  assert.equal(isBadgesMockFlag("true"), true);
  assert.equal(isBadgesMockFlag("1"), true);
  assert.equal(isBadgesMockFlag("YES"), true);
  assert.equal(isBadgesMockFlag("on"), true);
  assert.equal(isBadgesMockFlag("false"), false);
  assert.equal(isBadgesMockFlag("0"), false);
  assert.equal(isBadgesMockFlag(undefined), false);
  assert.equal(isBadgesMockFlag("true", "production"), false);
  assert.equal(isBadgesMockFlag("1", "production"), false);

  const prevApiUrl = process.env.NEXT_PUBLIC_API_URL;
  try {
    process.env.NEXT_PUBLIC_API_URL = "https://api.larngear.test///";
    assert.equal(
      resolveBadgesApiUrl("/api/badges/me"),
      "https://api.larngear.test/api/badges/me",
    );
    delete process.env.NEXT_PUBLIC_API_URL;
    assert.equal(resolveBadgesApiUrl("/api/badges/me"), "/api/badges/me");
  } finally {
    if (prevApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = prevApiUrl;
    }
  }
});

test("mock fixtures cover 0, partial, full 18 badges, all scan results, and all 8 houses", () => {
  assert.equal(MOCK_BADGES_EMPTY.earnedCount, 0);
  assert.equal(MOCK_BADGES_EMPTY.totalCount, 18);

  assert.equal(MOCK_BADGES_PARTIAL.earnedCount, 6);
  assert.equal(MOCK_BADGES_PARTIAL.totalCount, 18);
  assert.equal(MOCK_BADGES_PARTIAL.badges[0].earned, true);
  assert.equal(MOCK_BADGES_PARTIAL.badges[17].earned, false);

  assert.equal(MOCK_BADGES_FULL.earnedCount, 18);
  assert.equal(MOCK_BADGES_FULL.totalCount, 18);

  assert.deepEqual(Object.keys(MOCK_SCAN_RESULT_FIXTURES).sort(), [
    "already_collected",
    "inactive",
    "invalid",
    "no_house",
    "rate_limited",
    "success",
  ]);

  assert.equal(MOCK_ADMIN_BADGE_SUMMARY.houses.length, 8);
  assert.equal(MOCK_ADMIN_BADGE_SUMMARY.booths.length, 18);
});

test("mockBadgesApi supports full camper scan, rate limit, and Admin regenerate flows", async () => {
  resetMockBadgesState("empty");
  const initial = await mockBadgesApi.getMyBadges();
  assert.equal(initial.earnedCount, 0);

  // Valid manual code with lowercase + hyphens
  const manualOk = await mockBadgesApi.scanBadge({
    code: "cp2k - 7m9x",
    method: "manual",
  });
  assert.equal(manualOk.status, "success");
  const cpBooth = MOCK_ADMIN_BOOTHS.find((b) => b.manualCode === "CP2K7M9X");
  assert.equal(manualOk.badge?.number, cpBooth?.number);

  // Repeat via QR returns already_collected
  const repeatQr = await mockBadgesApi.scanBadge({
    code: cpBooth!.qrToken,
    method: "qr",
  });
  assert.equal(repeatQr.status, "already_collected");

  // Inactive booth (#18)
  const inactive = await mockBadgesApi.scanBadge({
    code: MOCK_ADMIN_BOOTHS[17].manualCode,
    method: "manual",
  });
  assert.equal(inactive.status, "inactive");

  // Admin regenerate invalidates old codes immediately
  const oldCode = MOCK_ADMIN_BOOTHS[1].manualCode;
  const regen = await mockBadgesApi.adminRegenerateQr(MOCK_ADMIN_BOOTHS[1].id);
  assert.notEqual(regen.manualCode, oldCode);

  const oldCodeScan = await mockBadgesApi.scanBadge({
    code: oldCode,
    method: "manual",
  });
  assert.equal(oldCodeScan.status, "invalid");

  // 5 wrong manual codes trigger rate_limited on 6th attempt
  for (let i = 0; i < 4; i += 1) {
    const wrong = await mockBadgesApi.scanBadge({
      code: `ZZZZ222${i + 2}`,
      method: "manual",
    });
    assert.equal(wrong.status, "invalid");
  }
  const locked = await mockBadgesApi.scanBadge({
    code: regen.manualCode,
    method: "manual",
  });
  assert.equal(locked.status, "rate_limited");
  assert.ok((locked.retryAfter ?? 0) >= 1);

  // Error preset throws BadgeApiError
  resetMockBadgesState("error");
  await assert.rejects(() => mockBadgesApi.getMyBadges(), BadgeApiError);
  resetMockBadgesState("partial");
});

test("real fetch client handles domain scan statuses, unknown codes, Retry-After, and session expiry", async () => {
  const prevMock = process.env.NEXT_PUBLIC_BADGES_MOCK;
  const originalFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_BADGES_MOCK = "false";

  try {
    // 429 rate_limited with Retry-After header returns cleanly without throwing
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ status: "rate_limited", badge: null }), {
        status: 429,
        headers: {
          "content-type": "application/json",
          "retry-after": "30",
        },
      })) as typeof fetch;

    const rateLimited = await scanBadge({ code: "WRNG2222", method: "manual" });
    assert.equal(rateLimited.status, "rate_limited");
    assert.equal(rateLimited.retryAfter, 30);

    // Unknown status code from future server on 2xx maps safely to "unknown"
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ status: "future_state", badge: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;

    const unknownRes = await scanBadge({ code: "CP2K7M9X", method: "manual" });
    assert.equal(unknownRes.status, "unknown");
    assert.ok(getBadgeScanStatusMessage(unknownRes.status).length > 0);

    // Non-domain 401/500 responses with a generic `{ status: "error" }` throw BadgeApiError
    for (const [httpStatus, expectedCode] of [
      [401, "UNAUTHORIZED"],
      [500, "INTERNAL_ERROR"],
    ] as const) {
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({ status: "error", message: "gateway error" }),
          {
            status: httpStatus,
            headers: { "content-type": "application/json" },
          },
        )) as typeof fetch;

      await assert.rejects(
        () => scanBadge({ code: "CP2K7M9X", method: "manual" }),
        (err: unknown) =>
          err instanceof BadgeApiError &&
          err.code === expectedCode &&
          err.status === httpStatus,
      );
    }

    // Non-JSON 200 response throws typed BadgeApiError instead of returning null
    globalThis.fetch = (async () =>
      new Response("<html>proxy error</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as typeof fetch;

    await assert.rejects(
      () => getMyBadges(),
      (err: unknown) =>
        err instanceof BadgeApiError &&
        err.code === "UNKNOWN_ERROR" &&
        err.status === 200,
    );

    // 401 SESSION_EXPIRED throws BadgeApiError for Providers.tsx QueryCache/MutationCache
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { code: "SESSION_EXPIRED" } }), {
        status: 401,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () => getMyBadges(),
      (err: unknown) =>
        err instanceof BadgeApiError &&
        err.code === "SESSION_EXPIRED" &&
        err.status === 401,
    );

    // Retry policy skips 4xx and retries 5xx/network once
    assert.equal(
      shouldRetryBadgeQuery(0, new BadgeApiError("FORBIDDEN", 403)),
      false,
    );
    assert.equal(
      shouldRetryBadgeQuery(0, new BadgeApiError("INTERNAL_ERROR", 500)),
      true,
    );
    assert.equal(
      shouldRetryBadgeQuery(1, new BadgeApiError("INTERNAL_ERROR", 500)),
      false,
    );
    assert.ok(
      getBadgeErrorMessage(new BadgeApiError("NETWORK_ERROR", null)).length > 0,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (prevMock === undefined) {
      delete process.env.NEXT_PUBLIC_BADGES_MOCK;
    } else {
      process.env.NEXT_PUBLIC_BADGES_MOCK = prevMock;
    }
  }
});
