import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import {
  type AdminBoothRow,
  type AdminHouseRow,
  type RegenerateQrRepository,
  buildAdminBadgeSummary,
  buildAdminBoothList,
  generateManualCode,
  generateQrToken,
  isValidUuid,
  parseAdminBoothUpdateInput,
  regenerateAdminBoothQr,
} from "@/lib/badges/admin";
import { isValidManualCodeFormat } from "@/lib/badges/camper";
import { PUT as putBooth } from "@/app/api/admin/badges/booths/[id]/route";
import { POST as postQr } from "@/app/api/admin/badges/booths/[id]/qr/route";

test("generateQrToken and generateManualCode produce strong valid credentials", () => {
  for (let i = 0; i < 30; i += 1) {
    const qr = generateQrToken();
    const manual = generateManualCode();
    assert.ok(qr.length >= 16 && qr.length <= 128);
    assert.equal(/\s/.test(qr), false);
    assert.equal(isValidManualCodeFormat(manual), true);
    assert.equal(/[OI01]/.test(manual), false);
  }
});

test("parseAdminBoothUpdateInput enforces safe badgeImage and rejects protected fields", () => {
  const valid = parseAdminBoothUpdateInput({
    name: "  วิศวกรรมคอมพิวเตอร์  ",
    badgeImage: "/images/badges/booth-1.png",
    isActive: false,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.value, {
      name: "วิศวกรรมคอมพิวเตอร์",
      badgeImage: "/images/badges/booth-1.png",
      isActive: false,
    });
  }

  // Empty object rejected
  assert.equal(parseAdminBoothUpdateInput({}).ok, false);

  // Secret/immutable fields rejected
  assert.equal(
    parseAdminBoothUpdateInput({ qrToken: "hacked-token-12345" }).ok,
    false,
  );
  assert.equal(
    parseAdminBoothUpdateInput({ manualCode: "AA223344" }).ok,
    false,
  );
  assert.equal(parseAdminBoothUpdateInput({ number: 5 }).ok, false);

  // Unsafe badgeImage schemes & traversal rejected
  for (const badImage of [
    "javascript:alert(1)",
    "data:image/svg+xml,<svg/>",
    "http://example.com/a.png",
    "//evil.com/a.png",
    "/images/../secret.png",
    "/images/bad\u0000.png",
  ]) {
    assert.equal(
      parseAdminBoothUpdateInput({ badgeImage: badImage }).ok,
      false,
      `Expected badgeImage "${badImage}" to be rejected`,
    );
  }

  // Valid https URL and null clearing accepted
  assert.equal(
    parseAdminBoothUpdateInput({
      badgeImage: "https://example.supabase.co/storage/v1/object/public/b.png",
    }).ok,
    true,
  );
  const cleared = parseAdminBoothUpdateInput({ badgeImage: "" });
  assert.equal(cleared.ok, true);
  if (cleared.ok) {
    assert.equal(cleared.value.badgeImage, null);
  }
});

test("regenerateAdminBoothQr rotates both codes atomically and retries on 23505 collision", async () => {
  let collisionsLeft = 2;
  const booth: AdminBoothRow = {
    id: "30000000-0000-4000-8000-000000000001",
    number: 1,
    name: "CP&CEDT",
    abbreviation: "CP&CEDT",
    badge_image: null,
    qr_token: "old-qr-token-000001",
    manual_code: "CP2K7M9X",
    is_active: true,
    updated_at: "2026-12-18T10:00:00.000Z",
    updated_by: null,
  };

  let updateCalls = 0;
  const repo: RegenerateQrRepository = {
    async findBoothCredentials(id) {
      return id === booth.id
        ? { qr_token: booth.qr_token, manual_code: booth.manual_code }
        : null;
    },
    async updateBoothCredentials(id, { qrToken, manualCode, adminId }) {
      updateCalls += 1;
      if (id !== booth.id) return { status: "conflict" };
      if (collisionsLeft > 0) {
        collisionsLeft -= 1;
        return { status: "collision" };
      }
      booth.qr_token = qrToken;
      booth.manual_code = manualCode;
      booth.updated_by = adminId;
      booth.updated_at = "2026-12-18T11:00:00.000Z";
      return { status: "updated", booth: { ...booth } };
    },
  };

  const res = await regenerateAdminBoothQr(repo, booth.id, "admin-123");
  assert.equal(res.status, "updated");
  if (res.status === "updated") {
    assert.equal(updateCalls, 3);
    assert.notEqual(res.data.qrPayload, "old-qr-token-000001");
    assert.notEqual(res.data.manualCode, "CP2K7M9X");
    assert.equal(isValidManualCodeFormat(res.data.manualCode), true);
    assert.equal(res.data.updatedBy, "admin-123");
  }

  // Concurrent regenerate returning conflict propagates cleanly
  const conflictRepo: RegenerateQrRepository = {
    async findBoothCredentials() {
      return { qr_token: "old-token", manual_code: "CP2K7M9X" };
    },
    async updateBoothCredentials() {
      return { status: "conflict" };
    },
  };
  const conflict = await regenerateAdminBoothQr(
    conflictRepo,
    booth.id,
    "admin-123",
  );
  assert.equal(conflict.status, "conflict");

  // Missing booth returns not_found
  const missing = await regenerateAdminBoothQr(
    repo,
    "30000000-0000-4000-8000-000000000099",
    "admin-123",
  );
  assert.equal(missing.status, "not_found");
});

test("buildAdminBoothList and buildAdminBadgeSummary match scans exactly with zero PII", () => {
  const houses: Array<AdminHouseRow> = [
    { id: "h1", name: "บาซิล", color: "#009440" },
    { id: "h2", name: "บาบูน", color: "#FCCDEB" },
  ];
  const booths: Array<AdminBoothRow> = [
    {
      id: "b2",
      number: 2,
      name: "EE",
      abbreviation: "EE",
      badge_image: null,
      qr_token: "qr-02-secret-value",
      manual_code: "EE4T8W2N",
      is_active: true,
      updated_at: "2026-12-18T10:00:00.000Z",
      updated_by: null,
    },
    {
      id: "b1",
      number: 1,
      name: "CP&CEDT",
      abbreviation: "CP&CEDT",
      badge_image: null,
      qr_token: "qr-01-secret-value",
      manual_code: "CP2K7M9X",
      is_active: true,
      updated_at: "2026-12-18T10:00:00.000Z",
      updated_by: null,
    },
  ];

  // Simulate > 1,000 scans to verify exact aggregation without truncation
  const scans = [
    ...Array.from({ length: 1200 }, () => ({ house_id: "h1", booth_id: "b1" })),
    ...Array.from({ length: 50 }, () => ({ house_id: "h1", booth_id: "b2" })),
  ];

  const list = buildAdminBoothList(booths, scans);
  assert.deepEqual(
    list.map((b) => [b.number, b.scanCount]),
    [
      [1, 1200],
      [2, 50],
    ],
  );

  const summary = buildAdminBadgeSummary(houses, booths, scans);
  assert.equal(summary.totalUniqueScans, 1250);

  const basil = summary.houses.find((h) => h.houseId === "h1");
  const baboon = summary.houses.find((h) => h.houseId === "h2");
  assert.equal(basil?.totalUniqueScans, 1250);
  assert.equal(baboon?.totalUniqueScans, 0);
  assert.deepEqual(
    basil?.booths.map((b) => [b.number, b.uniqueScans]),
    [
      [1, 1200],
      [2, 50],
    ],
  );
  assert.deepEqual(
    baboon?.booths.map((b) => [b.number, b.uniqueScans]),
    [
      [1, 0],
      [2, 0],
    ],
  );
});

test("Admin mutation routes reject cross-origin requests and invalid UUIDs safely", async () => {
  assert.equal(isValidUuid("not-a-uuid"), false);
  assert.equal(isValidUuid("30000000-0000-4000-8000-000000000001"), true);

  const crossOriginPut = new NextRequest(
    "https://passport.test/api/admin/badges/booths/not-a-uuid",
    {
      method: "PUT",
      headers: {
        origin: "https://evil.test",
        "content-type": "application/json",
      },
      body: JSON.stringify({ name: "Tampered" }),
    },
  );
  const putRes = await putBooth(crossOriginPut, {
    params: Promise.resolve({ id: "not-a-uuid" }),
  });
  assert.equal(putRes.status, 403);

  const crossOriginQr = new NextRequest(
    "https://passport.test/api/admin/badges/booths/30000000-0000-4000-8000-000000000001/qr",
    {
      method: "POST",
      headers: { origin: "https://evil.test" },
    },
  );
  const qrRes = await postQr(crossOriginQr, {
    params: Promise.resolve({
      id: "30000000-0000-4000-8000-000000000001",
    }),
  });
  assert.equal(qrRes.status, 403);
});
