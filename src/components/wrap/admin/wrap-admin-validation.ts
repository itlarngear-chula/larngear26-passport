import { isKnownWrapSlide, type WrapSlide } from "@/types/wrap";

export const ADMIN_WRAP_LIMITS = {
  staffLetterTextMax: 1000,
  staffLetterSignoffMax: 100,
  shortTextMax: 120,
} as const;

export type SlideValidationErrors = Record<string, string>;

const UNICODE_BLANK_RE = /^[\s\u200B\uFEFF]*$/u;

function isNonNegativeInteger(value: number | null): boolean {
  if (value === null) return true;
  return Number.isInteger(value) && value >= 0;
}

/**
 * Validates draft slides before calling `PATCH /api/admin/wrap/snapshots/:id`.
 * Keys in the returned record have the shape `<slideId>.<field>`.
 */
export function validateAdminSlides(
  slides: ReadonlyArray<WrapSlide>,
): SlideValidationErrors {
  const errors: SlideValidationErrors = {};

  for (const slide of slides) {
    if (!isKnownWrapSlide(slide)) continue;

    if (slide.type === "camp_intro") {
      if (!Number.isInteger(slide.days) || slide.days < 1 || slide.days > 30) {
        errors[`${slide.id}.days`] =
          "Days must be an integer between 1 and 30.";
      }
      if (UNICODE_BLANK_RE.test(slide.houseName)) {
        errors[`${slide.id}.houseName`] = "House name cannot be empty.";
      }
    } else if (slide.type === "badges") {
      if (!isNonNegativeInteger(slide.count)) {
        errors[`${slide.id}.count`] =
          "Badges count must be a non-negative integer or empty (null).";
      }
    } else if (slide.type === "game_score") {
      if (!isNonNegativeInteger(slide.points)) {
        errors[`${slide.id}.points`] =
          "Game points must be a non-negative integer or empty (null).";
      }
    } else if (slide.type === "house_messages") {
      if (!isNonNegativeInteger(slide.count)) {
        errors[`${slide.id}.count`] =
          "Message count must be a non-negative integer or empty (null).";
      }
    } else if (slide.type === "staff_letter") {
      const text = slide.text.trim();
      if (UNICODE_BLANK_RE.test(text)) {
        errors[`${slide.id}.text`] = "Staff letter text cannot be empty.";
      } else if (text.length > ADMIN_WRAP_LIMITS.staffLetterTextMax) {
        errors[`${slide.id}.text`] =
          `Staff letter must be at most ${ADMIN_WRAP_LIMITS.staffLetterTextMax} characters.`;
      }

      const signoff = slide.signoff.trim();
      if (UNICODE_BLANK_RE.test(signoff)) {
        errors[`${slide.id}.signoff`] = "Signoff cannot be empty.";
      } else if (signoff.length > ADMIN_WRAP_LIMITS.staffLetterSignoffMax) {
        errors[`${slide.id}.signoff`] =
          `Signoff must be at most ${ADMIN_WRAP_LIMITS.staffLetterSignoffMax} characters.`;
      }
    }
  }

  return errors;
}

export function markOverriddenField(
  existing: ReadonlyArray<string> | undefined,
  field: string,
): Array<string> {
  const next = new Set(existing ?? []);
  next.add(field);
  return Array.from(next);
}
