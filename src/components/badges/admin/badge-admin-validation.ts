export interface AdminBoothDraft {
  name: string;
  abbreviation: string;
  badgeImage: string;
  isActive: boolean;
}

export type AdminBoothValidationErrors = Partial<
  Record<"name" | "abbreviation" | "badgeImage", string>
>;

const MAX_BOOTH_NAME = 120;
const MAX_ABBREVIATION = 32;
const MAX_BADGE_IMAGE = 500;

/**
 * Formats an 8-character manual code as "XXXX XXXX" for print and Admin display.
 */
export function formatManualCodeDisplay(code: string): string {
  const cleaned = code.replace(/[\s-]+/g, "").toUpperCase();
  if (cleaned.length === 8) {
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4)}`;
  }
  return cleaned;
}

export function isSafeBadgeImageInput(value: string): boolean {
  if (value.length > MAX_BADGE_IMAGE) return false;
  if (/\s/.test(value) || value.includes("\0") || value.includes("..")) {
    return false;
  }
  if (value.startsWith("/")) {
    return !value.startsWith("//");
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateAdminBoothDraft(
  draft: AdminBoothDraft,
): AdminBoothValidationErrors {
  const errors: AdminBoothValidationErrors = {};
  const trimmedName = draft.name.trim();
  const trimmedAbbr = draft.abbreviation.trim();
  const trimmedImg = draft.badgeImage.trim();

  if (!trimmedName) {
    errors.name = "กรุณากรอกชื่อบูธ";
  } else if (trimmedName.length > MAX_BOOTH_NAME) {
    errors.name = `ชื่อบูธต้องไม่เกิน ${MAX_BOOTH_NAME} ตัวอักษร`;
  }

  if (!trimmedAbbr) {
    errors.abbreviation = "กรุณากรอกชื่อย่อภาควิชา (เช่น CP&CEDT)";
  } else if (trimmedAbbr.length > MAX_ABBREVIATION) {
    errors.abbreviation = `ชื่อย่อต้องไม่เกิน ${MAX_ABBREVIATION} ตัวอักษร`;
  }

  if (trimmedImg !== "" && !isSafeBadgeImageInput(trimmedImg)) {
    errors.badgeImage =
      "ลิงก์รูปต้องขึ้นต้นด้วย / (path ในเว็บ) หรือ https:// เท่านั้น";
  }

  return errors;
}
