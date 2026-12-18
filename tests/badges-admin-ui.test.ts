import assert from "node:assert/strict";
import test from "node:test";
import {
  formatManualCodeDisplay,
  validateAdminBoothDraft,
} from "@/components/badges/admin/badge-admin-validation";

test("formatManualCodeDisplay formats 8-char codes as XXXX XXXX", () => {
  assert.equal(formatManualCodeDisplay("cp2k7m9x"), "CP2K 7M9X");
  assert.equal(formatManualCodeDisplay("CP2K-7M9X"), "CP2K 7M9X");
  assert.equal(formatManualCodeDisplay("SHORT"), "SHORT");
});

test("validateAdminBoothDraft accepts valid fields and rejects unsafe images or blanks", () => {
  assert.deepEqual(
    validateAdminBoothDraft({
      name: "วิศวกรรมคอมพิวเตอร์",
      abbreviation: "CP&CEDT",
      badgeImage: "/images/badges/booth-01.png",
      isActive: true,
    }),
    {},
  );

  assert.deepEqual(
    validateAdminBoothDraft({
      name: "วิศวกรรมไฟฟ้า",
      abbreviation: "EE",
      badgeImage: "",
      isActive: false,
    }),
    {},
  );

  const bad = validateAdminBoothDraft({
    name: "   ",
    abbreviation: "",
    badgeImage: "javascript:alert(1)",
    isActive: true,
  });
  assert.ok(bad.name);
  assert.ok(bad.abbreviation);
  assert.ok(bad.badgeImage);

  for (const unsafe of [
    "data:image/svg+xml,<svg/>",
    "http://example.com/a.png",
    "//evil.com/a.png",
    "/images/../secret.png",
  ]) {
    const err = validateAdminBoothDraft({
      name: "Valid",
      abbreviation: "VLD",
      badgeImage: unsafe,
      isActive: true,
    });
    assert.ok(err.badgeImage, `Expected "${unsafe}" to fail validation`);
  }
});
