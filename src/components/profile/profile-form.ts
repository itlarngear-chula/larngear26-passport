/**
 * Profile popup logic, kept free of React so it can be unit tested:
 * starting values, checks before sending, the fields that changed, and the
 * text for each error.
 */
import { hasUnsupportedCharacter } from "@/components/messages/message-form";
import {
  MESSAGES,
  localizeFieldError,
  validateSetup,
} from "@/components/setup/setup-form";
import {
  UNKNOWN_DEPARTMENT,
  departmentForApi,
  isDepartment,
  type DepartmentChoice,
} from "@/config/departments";
import { toProfileFormErrors } from "@/lib/api/camper";
import { ApiError } from "@/lib/api/request";
import { AvatarImageError } from "@/lib/camper/avatar-image";
import {
  PROFILE_LIMITS,
  type CamperProfile,
  type ProfileUpdate,
} from "@/types/camper";

export type ProfileFormValues = {
  displayName: string;
  department: DepartmentChoice;
  bio: string;
};

export type ProfileFieldErrors = Partial<
  Record<keyof ProfileFormValues, string>
>;

export const SAVE_FAILED_MESSAGE = "บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง";
export const BIO_TOO_LONG_MESSAGE = `ประวัติยาวได้ไม่เกิน ${PROFILE_LIMITS.bioMax} ตัวอักษร`;
export const BIO_UNSUPPORTED_MESSAGE = "ประวัติมีอักขระที่ใช้ไม่ได้";

export function toFormValues(
  profile: Pick<CamperProfile, "displayName" | "department" | "bio">,
): ProfileFormValues {
  return {
    displayName: profile.displayName ?? "",
    department: isDepartment(profile.department)
      ? profile.department
      : UNKNOWN_DEPARTMENT,
    bio: profile.bio ?? "",
  };
}

/**
 * Checks the form before it is sent. An empty result means it is valid.
 * The name uses the setup page's rule and Thai text, so both pages agree.
 */
export function validateProfileForm(
  values: ProfileFormValues,
): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const { displayName } = validateSetup({ ...values, avatarKey: null });
  if (displayName) errors.displayName = displayName;

  if (values.bio.trim().length > PROFILE_LIMITS.bioMax)
    errors.bio = BIO_TOO_LONG_MESSAGE;
  else if (hasUnsupportedCharacter(values.bio))
    errors.bio = BIO_UNSUPPORTED_MESSAGE;
  return errors;
}

/**
 * Only what the camper changed, as the PATCH body. Empty when nothing
 * changed: the API refuses an empty body, so the form should not send it.
 *
 * Compares with the form's first values, not the profile: a department that
 * is not in the list starts as "ยังไม่ทราบ", and must not be cleared when
 * the camper only edits the name.
 */
export function getChangedFields(
  initial: ProfileFormValues,
  values: ProfileFormValues,
): ProfileUpdate {
  const changes: ProfileUpdate = {};
  const displayName = values.displayName.trim();
  const bio = values.bio.trim();
  if (displayName !== initial.displayName) changes.displayName = displayName;
  if (values.department !== initial.department)
    changes.department = departmentForApi(values.department);
  if (bio !== initial.bio) changes.bio = bio || null;
  return changes;
}

/**
 * Where to show a failed save: under its field when the form has one, else
 * SAVE_FAILED_MESSAGE above the buttons (network, server, other fields).
 */
export function toSaveErrors(error: unknown): {
  fieldErrors: ProfileFieldErrors;
  formError: string | null;
} {
  const { fieldErrors: apiErrors, formError } = toProfileFormErrors(error);
  const fieldErrors: ProfileFieldErrors = {};
  if (apiErrors.displayName)
    fieldErrors.displayName = localizeFieldError(
      "displayName",
      apiErrors.displayName,
    );
  if (apiErrors.department)
    fieldErrors.department = localizeFieldError(
      "department",
      apiErrors.department,
    );
  if (apiErrors.bio) fieldErrors.bio = BIO_TOO_LONG_MESSAGE;

  const hasOtherError =
    formError !== null ||
    apiErrors.avatarKey !== undefined ||
    Object.keys(fieldErrors).length === 0;
  return {
    fieldErrors,
    formError: hasOtherError ? SAVE_FAILED_MESSAGE : null,
  };
}

/** Thai text for a photo that can't be used or uploaded, as on /setup. */
export function avatarErrorMessage(error: unknown): string {
  if (error instanceof AvatarImageError) {
    if (error.code === "NOT_AN_IMAGE") return MESSAGES.avatarNotImage;
    if (error.code === "TOO_LARGE") return MESSAGES.avatarTooLarge;
    return MESSAGES.avatarUnreadable;
  }
  if (error instanceof ApiError) {
    if (error.code === "PAYLOAD_TOO_LARGE") return MESSAGES.avatarTooLarge;
    if (error.code === "VALIDATION_ERROR") return MESSAGES.avatarUnreadable;
  }
  return MESSAGES.avatarUploadFailed;
}
