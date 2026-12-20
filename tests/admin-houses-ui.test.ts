import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  buildHousePatchPayload,
  computeOnboardingPercent,
  countHouseDraftChanges,
  HOUSE_IMAGE_CATALOG,
  houseToDraft,
  MAX_HOUSE_DESCRIPTION,
  MAX_HOUSE_MOTTO,
  validateHouseDraft,
} from "@/components/admin/houses/house-admin-helpers";
import { createMockCampers, createMockHouses } from "@/mocks/admin/fixtures";

test("house draft helpers compute dirty counts, minimal PATCH payloads, and validate catalog/limits", () => {
  const house = createMockHouses(createMockCampers(16))[3];
  const draft = houseToDraft(house);

  assert.equal(countHouseDraftChanges(house, draft), 0);
  assert.deepEqual(buildHousePatchPayload(house, draft), {});

  const edited = {
    ...draft,
    motto: "คำขวัญใหม่สดๆ",
    imageReference: HOUSE_IMAGE_CATALOG[0].path,
  };
  assert.equal(countHouseDraftChanges(house, edited), 2);
  assert.deepEqual(buildHousePatchPayload(house, edited), {
    motto: "คำขวัญใหม่สดๆ",
    imageReference: "/images/houses/house-1.png",
  });

  const invalid = validateHouseDraft({
    motto: "ก".repeat(MAX_HOUSE_MOTTO + 1),
    description: "ข".repeat(MAX_HOUSE_DESCRIPTION + 1),
    imageReference: "https://evil.example/a.png",
  });
  assert.ok(invalid.motto);
  assert.ok(invalid.description);
  assert.ok(invalid.imageReference);

  assert.deepEqual(
    validateHouseDraft({
      motto: "สั้นกระชับ",
      description: "คำอธิบายบ้าน",
      imageReference: "/images/houses/house-8.png",
    }),
    {},
  );
});

test("computeOnboardingPercent handles zero members and clamps 0..100 safely", () => {
  assert.equal(computeOnboardingPercent(0, 0), 0);
  assert.equal(computeOnboardingPercent(30, 27), 90);
  assert.equal(computeOnboardingPercent(10, 15), 100);
});

test("Admin house components use CSS theme tokens with zero raw hex color values", () => {
  const hexPattern = /#[0-9a-fA-F]{3,8}\b/;
  const dir = join(process.cwd(), "src", "components", "admin", "houses");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))
    .map((f) => join(dir, f));

  for (const filePath of files) {
    const content = readFileSync(filePath, "utf8");
    const match = hexPattern.exec(content);
    assert.equal(
      match,
      null,
      `Found raw hex color "${match?.[0]}" in ${filePath}; use var(--admin-*) tokens instead.`,
    );
  }
});

test("houseNumberFromThemeKey reads the canonical house number", async () => {
  const { houseNumberFromThemeKey } =
    await import("@/components/admin/houses/house-admin-helpers");
  assert.equal(houseNumberFromThemeKey("house-6"), 6);
  assert.equal(houseNumberFromThemeKey("house-1"), 1);
  assert.equal(houseNumberFromThemeKey("house-12"), 12);
  assert.equal(houseNumberFromThemeKey(null), null);
  assert.equal(houseNumberFromThemeKey("house-0"), null);
  assert.equal(houseNumberFromThemeKey("lion"), null);
  assert.equal(houseNumberFromThemeKey("house-6-old"), null);
});
