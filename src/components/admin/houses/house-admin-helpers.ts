import type { AdminHouse, AdminUpdateHouseRequest } from "@/types/admin";

export const MAX_HOUSE_MOTTO = 160;

/**
 * Canonical house number from the theme key ("house-6" → 6), so the number on
 * the card matches the camp's house numbering whatever order the list is in.
 * Returns null for a missing or unexpected key.
 */
export function houseNumberFromThemeKey(
  themeKey: string | null,
): number | null {
  const match = /^house-([1-9][0-9]?)$/.exec(themeKey ?? "");
  return match ? Number(match[1]) : null;
}
export const MAX_HOUSE_DESCRIPTION = 500;

export const HOUSE_IMAGE_CATALOG: ReadonlyArray<{
  path: string;
  label: string;
}> = [
  { path: "/images/houses/house-1.png", label: "มาสคอต 1" },
  { path: "/images/houses/house-2.png", label: "มาสคอต 2" },
  { path: "/images/houses/house-3.png", label: "มาสคอต 3" },
  { path: "/images/houses/house-4.png", label: "มาสคอต 4" },
  { path: "/images/houses/house-5.png", label: "มาสคอต 5" },
  { path: "/images/houses/house-6.png", label: "มาสคอต 6" },
  { path: "/images/houses/house-7.png", label: "มาสคอต 7" },
  { path: "/images/houses/house-8.png", label: "มาสคอต 8" },
];

const ALLOWED_HOUSE_IMAGES = new Set(
  HOUSE_IMAGE_CATALOG.map((item) => item.path),
);

export interface HouseEditDraft {
  motto: string;
  description: string;
  imageReference: string;
}

export function houseToDraft(house: AdminHouse): HouseEditDraft {
  return {
    motto: house.motto ?? "",
    description: house.description ?? "",
    imageReference: house.imageReference ?? "",
  };
}

function normalizeOptional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function countHouseDraftChanges(
  house: AdminHouse,
  draft: HouseEditDraft,
): number {
  let count = 0;
  if (normalizeOptional(draft.motto) !== (house.motto ?? null)) count += 1;
  if (normalizeOptional(draft.description) !== (house.description ?? null)) {
    count += 1;
  }
  if (
    normalizeOptional(draft.imageReference) !== (house.imageReference ?? null)
  ) {
    count += 1;
  }
  return count;
}

export function buildHousePatchPayload(
  house: AdminHouse,
  draft: HouseEditDraft,
): AdminUpdateHouseRequest {
  const payload: AdminUpdateHouseRequest = {};
  const nextMotto = normalizeOptional(draft.motto);
  const nextDesc = normalizeOptional(draft.description);
  const nextImg = normalizeOptional(draft.imageReference);

  if (nextMotto !== (house.motto ?? null)) payload.motto = nextMotto;
  if (nextDesc !== (house.description ?? null)) payload.description = nextDesc;
  if (nextImg !== (house.imageReference ?? null)) {
    payload.imageReference = nextImg;
  }
  return payload;
}

export function validateHouseDraft(
  draft: HouseEditDraft,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const mottoLen = Array.from(draft.motto.trim()).length;
  const descLen = Array.from(draft.description.trim()).length;
  const img = draft.imageReference.trim();

  if (mottoLen > MAX_HOUSE_MOTTO) {
    errors.motto = `คำขวัญต้องไม่เกิน ${MAX_HOUSE_MOTTO} ตัวอักษร`;
  }
  if (descLen > MAX_HOUSE_DESCRIPTION) {
    errors.description = `คำอธิบายบ้านต้องไม่เกิน ${MAX_HOUSE_DESCRIPTION} ตัวอักษร`;
  }
  if (img !== "" && !ALLOWED_HOUSE_IMAGES.has(img)) {
    errors.imageReference = "กรุณาเลือกภาพมาสคอตจากชุดที่มีในระบบเท่านั้น";
  }
  return errors;
}

export function computeOnboardingPercent(
  memberCount: number,
  onboardingCompleted: number,
): number {
  if (memberCount <= 0) return 0;
  return Math.min(
    100,
    Math.max(0, Math.round((onboardingCompleted / memberCount) * 100)),
  );
}
