/**
 * Setup form logic, kept free of React so it can be unit tested:
 * validation (same rules as the API), the avatar choices, the resume draft,
 * what "เสร็จสิ้น" and "ข้าม" send, and Thai text for API errors.
 *
 * The screen (UXUI-02) is one page: profile picture, display name and the
 * department the camper wants to study.
 */
import { AVATAR_PRESETS } from "@/config/avatars";
import {
  UNKNOWN_DEPARTMENT,
  departmentForApi,
  isDepartment,
  isDepartmentChoice,
  type DepartmentChoice,
} from "@/config/departments";
import {
  PROFILE_LIMITS,
  type CamperProfile,
  type EditableProfileField,
  type OnboardingInput,
} from "@/types/camper";

/** The profile fields this page edits. */
export const SETUP_FIELDS = ["displayName", "department", "avatarKey"] as const;
export type SetupField = (typeof SETUP_FIELDS)[number];

export type SetupValues = {
  displayName: string;
  department: DepartmentChoice;
  /** null is the default picture (DEFAULT_AVATAR_KEY). */
  avatarKey: string | null;
};

export type SetupFieldErrors = Partial<Record<SetupField, string>>;

export function isSetupField(field: string): field is SetupField {
  return (SETUP_FIELDS as ReadonlyArray<string>).includes(field);
}

export const MESSAGES = {
  displayNameRequired: "กรุณากรอกชื่อที่จะแสดง",
  displayNameTooLong: `ชื่อที่แสดงยาวได้ไม่เกิน ${PROFILE_LIMITS.displayNameMax} ตัวอักษร`,
  departmentInvalid: "กรุณาเลือกภาควิชาจากรายการ",
  avatarInvalid: "เลือกรูปโปรไฟล์ใหม่อีกครั้ง",
  avatarNotImage: "ไฟล์นี้ไม่ใช่รูปภาพ",
  avatarUnreadable: "เปิดรูปนี้ไม่ได้ ลองใช้รูปแบบ JPG หรือ PNG",
  avatarTooLarge: "รูปมีขนาดใหญ่เกินไป ลองใช้รูปอื่น",
  avatarUploadFailed: "อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง",
} as const;

// Same "blank" as the API: whitespace plus zero-width space / BOM.
const isBlank = (s: string) => /^[\s​﻿]*$/u.test(s);

/** Field errors; empty when the form can be sent. */
export function validateSetup(values: SetupValues): SetupFieldErrors {
  const name = values.displayName.trim();
  if (isBlank(name)) return { displayName: MESSAGES.displayNameRequired };
  if (name.length > PROFILE_LIMITS.displayNameMax)
    return { displayName: MESSAGES.displayNameTooLong };
  return {};
}

/** "เสร็จสิ้น": every field; "ยังไม่ทราบ" is sent as department null. */
export function toOnboardingInput(values: SetupValues): OnboardingInput {
  return {
    displayName: values.displayName.trim(),
    department: departmentForApi(values.department),
    avatarKey: values.avatarKey,
  };
}

/** Cuts to the API's limit without splitting an emoji in half. */
function fitDisplayName(name: string): string {
  let chars = Array.from(name.trim());
  while (chars.join("").length > PROFILE_LIMITS.displayNameMax)
    chars = chars.slice(0, -1);
  return chars.join("").trim();
}

/**
 * The name "ข้าม" uses: the first non-blank of the saved display name,
 * nickname, first name and LG ID. The camper can change it later.
 */
export function defaultDisplayName(
  profile: Pick<
    CamperProfile,
    "displayName" | "nickname" | "firstName" | "lgId"
  >,
): string {
  for (const name of [
    profile.displayName,
    profile.nickname,
    profile.firstName,
    profile.lgId,
  ]) {
    if (name && !isBlank(name)) return fitDisplayName(name);
  }
  return profile.lgId;
}

/** "ข้าม": finish setup with the defaults, whatever the form holds. */
export function skipOnboardingInput(
  profile: Pick<
    CamperProfile,
    "displayName" | "nickname" | "firstName" | "lgId"
  >,
): OnboardingInput {
  return {
    displayName: defaultDisplayName(profile),
    department: null,
    avatarKey: null,
  };
}

/**
 * Thai text for the API's validation messages (docs/api/camper.md); any
 * other displayName message is shown as the API sent it.
 */
export function localizeFieldError(
  field: EditableProfileField,
  message: string,
): string {
  if (field === "displayName") {
    if (/cannot be empty|is required/i.test(message))
      return MESSAGES.displayNameRequired;
    if (/at most/i.test(message)) return MESSAGES.displayNameTooLong;
    return message;
  }
  // Every department in the list fits the API's rules, so an error means a
  // value that isn't ours (e.g. a stale draft); same for avatars.
  if (field === "department") return MESSAGES.departmentInvalid;
  return MESSAGES.avatarInvalid;
}

// ---- Avatar choices ----

const PRESET_KEYS = new Set<string>(AVATAR_PRESETS.map((p) => p.key));

/** Avatar keys the page can show: none, a preset, or the camper's upload. */
export function isSetupAvatarKey(key: unknown): key is string | null {
  if (key === null) return true;
  if (typeof key !== "string" || key.length > PROFILE_LIMITS.avatarKeyMax)
    return false;
  return (
    PRESET_KEYS.has(key) ||
    /^storage:campers\/[0-9a-f-]+(?:\?v=\d+)?$/i.test(key)
  );
}

/** The first of these keys that is an upload; null when none is. */
export function findUploadedKey(
  ...keys: ReadonlyArray<string | null>
): string | null {
  return (
    keys.find((key) => key?.startsWith("storage:") && isSetupAvatarKey(key)) ??
    null
  );
}

/**
 * The avatar to show as chosen when an upload finishes: the new photo, unless
 * the camper chose a preset while waiting. An older photo is not kept, because
 * the new one replaces its file.
 */
export function avatarAfterUpload(
  keyBefore: string | null,
  keyNow: string | null,
  newUploadKey: string,
): string | null {
  const chosePreset = keyNow !== keyBefore && findUploadedKey(keyNow) === null;
  return chosePreset ? keyNow : newUploadKey;
}

/**
 * The carousel, left to right: the camper's upload (if any), then the
 * presets. The upload stays when another one is chosen, so the camper can go
 * back to it.
 */
export function avatarChoices(uploadedKey: string | null): Array<string> {
  return [
    ...(uploadedKey === null ? [] : [uploadedKey]),
    ...AVATAR_PRESETS.map((p) => p.key),
  ];
}

// ---- Resume draft ----

/** localStorage key; one draft per camper so a shared device can't mix them. */
export const draftStorageKey = (camperId: string) =>
  `lg26:setup-draft:${camperId}`;

export type SetupDraft = Partial<SetupValues>;

/**
 * The usable fields of a stored draft; null when there's nothing usable.
 * Drafts from the earlier multi-step flow ({ step, values }) still load.
 */
export function parseDraft(raw: string | null): SetupDraft | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const values = (data as { values?: unknown } | null)?.values;
  if (typeof values !== "object" || values === null) return null;
  const v = values as Record<string, unknown>;

  const draft: SetupDraft = {};
  if (typeof v.displayName === "string") draft.displayName = v.displayName;
  if (isDepartmentChoice(v.department)) draft.department = v.department;
  if ("avatarKey" in v && isSetupAvatarKey(v.avatarKey))
    draft.avatarKey = v.avatarKey;
  return Object.keys(draft).length > 0 ? draft : null;
}

export function serializeDraft(values: SetupValues): string {
  return JSON.stringify({ values });
}

/**
 * Where the form starts: the saved draft where it has a value, else what
 * the server has. The name falls back to the nickname. A department not
 * in the list, or none, starts as "ยังไม่ทราบ".
 */
export function initialSetupValues(
  profile: Pick<
    CamperProfile,
    "displayName" | "nickname" | "department" | "avatarKey"
  >,
  draft: SetupDraft | null,
): SetupValues {
  return {
    displayName:
      draft?.displayName ?? profile.displayName ?? profile.nickname ?? "",
    department:
      draft?.department ??
      (isDepartment(profile.department)
        ? profile.department
        : UNKNOWN_DEPARTMENT),
    avatarKey:
      draft && "avatarKey" in draft
        ? (draft.avatarKey ?? null)
        : isSetupAvatarKey(profile.avatarKey)
          ? profile.avatarKey
          : null,
  };
}
