import assert from "node:assert/strict";
import test from "node:test";
import {
  type BadgeScanRepository,
  type PublicBoothRow,
  buildCamperBadgeCollection,
  normalizeManualCode,
  parseScanBadgeInput,
  processCamperBadgeScan,
} from "@/lib/badges/camper";

function createInMemoryBadgeRepo(options?: {
  booths?: Array<PublicBoothRow & { qr_token: string; manual_code: string }>;
  enforceGeneralLimit?: boolean;
}) {
  const booths = options?.booths ?? [
    {
      id: "booth-1",
      number: 1,
      name: "วิศวกรรมคอมพิวเตอร์และเทคโนโลยีดิจิทัล",
      abbreviation: "CP&CEDT",
      badge_image: null,
      is_active: true,
      qr_token: "lg26-secret-qr-01",
      manual_code: "CP2K7M9X",
    },
    {
      id: "booth-2",
      number: 2,
      name: "วิศวกรรมไฟฟ้า",
      abbreviation: "EE",
      badge_image: null,
      is_active: false,
      qr_token: "lg26-secret-qr-02",
      manual_code: "EE4T8W2N",
    },
  ];

  const scans = new Map<string, string>();
  const rateCounts = new Map<string, number>();

  const toPublic = (
    b: PublicBoothRow & { qr_token: string; manual_code: string },
  ): PublicBoothRow => ({
    id: b.id,
    number: b.number,
    name: b.name,
    abbreviation: b.abbreviation,
    badge_image: b.badge_image,
    is_active: b.is_active,
  });

  const repo: BadgeScanRepository = {
    async consumeRateLimit(bucket, maxAttempts, windowSeconds) {
      if (bucket.startsWith("badge:scan:") && !options?.enforceGeneralLimit) {
        return 0;
      }
      const next = (rateCounts.get(bucket) ?? 0) + 1;
      rateCounts.set(bucket, next);
      return next > maxAttempts ? windowSeconds : 0;
    },
    async getActiveLockoutSeconds(bucket, maxAttempts) {
      const count = rateCounts.get(bucket) ?? 0;
      return count >= maxAttempts ? 45 : 0;
    },
    async findBoothByQrToken(qrToken) {
      const found = booths.find((b) => b.qr_token === qrToken);
      return found ? toPublic(found) : null;
    },
    async findBoothByManualCode(manualCode) {
      const found = booths.find((b) => b.manual_code === manualCode);
      return found ? toPublic(found) : null;
    },
    async insertScan({ camperId, boothId }) {
      const key = `${camperId}:${boothId}`;
      if (scans.has(key)) {
        return { status: "duplicate" };
      }
      const scannedAt = "2026-12-19T10:00:00.000Z";
      scans.set(key, scannedAt);
      return { status: "inserted", scannedAt };
    },
    async findExistingScanTime(camperId, boothId) {
      return scans.get(`${camperId}:${boothId}`) ?? null;
    },
  };

  return { repo, scans };
}

test("normalizeManualCode and parseScanBadgeInput validate and normalize cleanly", () => {
  assert.equal(normalizeManualCode(" cp2k - 7m9x "), "CP2K7M9X");

  const valid = parseScanBadgeInput({ code: "  cp2k-7m9x ", method: "manual" });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.value, { code: "cp2k-7m9x", method: "manual" });
  }

  const badMethod = parseScanBadgeInput({ code: "CP2K7M9X", method: "nfc" });
  assert.equal(badMethod.ok, false);

  const nullByte = parseScanBadgeInput({
    code: "CP2K\u00007M9X",
    method: "manual",
  });
  assert.equal(nullByte.ok, false);

  const emptyCode = parseScanBadgeInput({ code: "   ", method: "qr" });
  assert.equal(emptyCode.ok, false);
});

test("buildCamperBadgeCollection sorts earned first then unearned in booth order and strips secrets", () => {
  const booths = [
    {
      id: "b1",
      number: 1,
      name: "Booth 1",
      abbreviation: "CP&CEDT",
      badge_image: null,
      is_active: true,
      qr_token: "SHOULD_NOT_LEAK_1",
      manual_code: "CP2K7M9X",
    },
    {
      id: "b2",
      number: 2,
      name: "Booth 2",
      abbreviation: "EE",
      badge_image: "/img/ee.png",
      is_active: true,
      qr_token: "SHOULD_NOT_LEAK_2",
      manual_code: "EE4T8W2N",
    },
    {
      id: "b3",
      number: 3,
      name: "Booth 3",
      abbreviation: "ME",
      badge_image: null,
      is_active: true,
      qr_token: "SHOULD_NOT_LEAK_3",
      manual_code: "ME5J9V3Q",
    },
  ] as unknown as Array<PublicBoothRow>;

  const result = buildCamperBadgeCollection(booths, [
    { booth_id: "b1", scanned_at: "2026-12-19T09:00:00.000Z" },
    { booth_id: "b3", scanned_at: "2026-12-19T11:00:00.000Z" },
  ]);

  assert.equal(result.earnedCount, 2);
  assert.equal(result.totalCount, 3);
  assert.deepEqual(
    result.badges.map((b) => b.id),
    ["b3", "b1", "b2"],
  );
  assert.equal(result.badges[0].earned, true);
  assert.equal(result.badges[2].earned, false);
  assert.equal(result.badges[2].earnedAt, null);

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes("SHOULD_NOT_LEAK"), false);
  assert.equal(serialized.includes("CP2K7M9X"), false);
  assert.equal(serialized.includes("qr_token"), false);
  assert.equal(serialized.includes("manual_code"), false);
});

test("QR scan then manual code for same booth creates one scan and returns already_collected", async () => {
  const { repo, scans } = createInMemoryBadgeRepo();

  const first = await processCamperBadgeScan(repo, {
    camperId: "camper-1",
    houseId: "house-1",
    code: "lg26-secret-qr-01",
    method: "qr",
  });
  assert.equal(first.httpStatus, 201);
  assert.equal(first.body.status, "success");
  assert.equal(first.body.badge?.abbreviation, "CP&CEDT");
  assert.equal(scans.size, 1);

  // Typing the normalized manual code for the same booth must not create a second scan.
  const second = await processCamperBadgeScan(repo, {
    camperId: "camper-1",
    houseId: "house-1",
    code: "cp2k - 7m9x",
    method: "manual",
  });
  assert.equal(second.httpStatus, 200);
  assert.equal(second.body.status, "already_collected");
  assert.equal(second.body.badge?.earnedAt, "2026-12-19T10:00:00.000Z");
  assert.equal(scans.size, 1);

  const serialized = JSON.stringify(second.body);
  assert.equal(serialized.includes("lg26-secret-qr-01"), false);
  assert.equal(serialized.includes("CP2K7M9X"), false);
});

test("processCamperBadgeScan handles invalid, inactive, no_house, and general rate limit", async () => {
  const { repo } = createInMemoryBadgeRepo();

  const noHouse = await processCamperBadgeScan(repo, {
    camperId: "camper-1",
    houseId: null,
    code: "lg26-secret-qr-01",
    method: "qr",
  });
  assert.equal(noHouse.httpStatus, 409);
  assert.equal(noHouse.body.status, "no_house");

  const inactive = await processCamperBadgeScan(repo, {
    camperId: "camper-1",
    houseId: "house-1",
    code: "EE4T-8W2N",
    method: "manual",
  });
  assert.equal(inactive.httpStatus, 409);
  assert.equal(inactive.body.status, "inactive");

  const invalid = await processCamperBadgeScan(repo, {
    camperId: "camper-1",
    houseId: "house-1",
    code: "old-regenerated-qr-token",
    method: "qr",
  });
  assert.equal(invalid.httpStatus, 400);
  assert.equal(invalid.body.status, "invalid");

  // General per-camper scan rate limit (1/sec)
  const limited = createInMemoryBadgeRepo({ enforceGeneralLimit: true });
  const ok = await processCamperBadgeScan(limited.repo, {
    camperId: "camper-2",
    houseId: "house-1",
    code: "lg26-secret-qr-01",
    method: "qr",
  });
  assert.equal(ok.httpStatus, 201);

  const tooFast = await processCamperBadgeScan(limited.repo, {
    camperId: "camper-2",
    houseId: "house-1",
    code: "lg26-secret-qr-01",
    method: "qr",
  });
  assert.equal(tooFast.httpStatus, 429);
  assert.equal(tooFast.body.status, "rate_limited");
  assert.ok((tooFast.retryAfter ?? 0) >= 1);
});

test("repeated wrong manual codes trigger rate_limited lockout", async () => {
  const { repo } = createInMemoryBadgeRepo();

  for (let i = 0; i < 5; i += 1) {
    const attempt = await processCamperBadgeScan(repo, {
      camperId: "camper-guess",
      houseId: "house-1",
      code: `WRNG222${i + 2}`,
      method: "manual",
    });
    assert.equal(attempt.httpStatus, 400);
    assert.equal(attempt.body.status, "invalid");
  }

  // 6th manual attempt within the window is blocked even if the code is valid,
  // and passing method: "qr" with an 8-char manual code cannot bypass the lockout.
  const locked = await processCamperBadgeScan(repo, {
    camperId: "camper-guess",
    houseId: "house-1",
    code: "CP2K7M9X",
    method: "manual",
  });
  assert.equal(locked.httpStatus, 429);
  assert.equal(locked.body.status, "rate_limited");
  assert.ok((locked.retryAfter ?? 0) >= 1);

  const bypassAttempt = await processCamperBadgeScan(repo, {
    camperId: "camper-guess",
    houseId: "house-1",
    code: "CP2K7M9X",
    method: "qr",
  });
  assert.equal(bypassAttempt.httpStatus, 429);
  assert.equal(bypassAttempt.body.status, "rate_limited");
});
