/**
 * Setup flow logic, kept free of React so it can be unit tested:
 * steps, per-step validation (same rules as the API), the resume draft,
 * and mapping API validation errors back to the right step.
 */
import {
  isDepartment,
  isDepartmentChoice,
  departmentForApi,
  type DepartmentChoice,
} from "@/config/departments";
import {
  PROFILE_LIMITS,
  type CamperProfile,
  type EditableProfileField,
  type OnboardingInput,
} from "@/types/camper";

export const SETUP_STEPS = ["name", "department", "review"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/**
 * The profile fields this flow edits. avatarKey (and anything else D3 adds)
 * waits for the UXUI-02 design.
 */
export const SETUP_FIELDS = ["displayName", "department"] as const;
export type SetupField = (typeof SETUP_FIELDS)[number];

export type SetupValues = {
  displayName: string;
  /** "" until the camper picks one; "unknown" is "ยังไม่ทราบ". */
  department: DepartmentChoice | "";
};

export type SetupFieldErrors = Partial<Record<SetupField, string>>;

/** The step where each field is edited. */
export const FIELD_STEP: Record<SetupField, SetupStep> = {
  displayName: "name",
  department: "department",
};

const STEP_FIELDS: Record<SetupStep, ReadonlyArray<SetupField>> = {
  name: ["displayName"],
  department: ["department"],
  review: [],
};

export function isSetupField(field: string): field is SetupField {
  return (SETUP_FIELDS as ReadonlyArray<string>).includes(field);
}

export const MESSAGES = {
  displayNameRequired: "กรุณากรอกชื่อที่จะแสดง",
  displayNameTooLong: `ชื่อที่แสดงยาวได้ไม่เกิน ${PROFILE_LIMITS.displayNameMax} ตัวอักษร`,
  departmentRequired: "กรุณาเลือกภาคที่อยากเข้า",
  departmentInvalid: "กรุณาเลือกภาคจากรายการ",
} as const;

// Same "blank" as the API: whitespace plus zero-width space / BOM.
const isBlank = (s: string) => /^[\s​﻿]*$/u.test(s);

function validateField(
  field: SetupField,
  values: SetupValues,
): string | undefined {
  switch (field) {
    case "displayName": {
      const v = values.displayName.trim();
      if (isBlank(v)) return MESSAGES.displayNameRequired;
      if (v.length > PROFILE_LIMITS.displayNameMax)
        return MESSAGES.displayNameTooLong;
      return undefined;
    }
    case "department":
      return values.department === "" ? MESSAGES.departmentRequired : undefined;
  }
}

/** Errors for the fields on one step; empty when the step is valid. */
export function validateStep(
  step: SetupStep,
  values: SetupValues,
): SetupFieldErrors {
  const errors: SetupFieldErrors = {};
  for (const field of STEP_FIELDS[step]) {
    const message = validateField(field, values);
    if (message) errors[field] = message;
  }
  return errors;
}

/** The first step with an invalid field, or null when all are valid. */
export function firstInvalidStep(values: SetupValues): SetupStep | null {
  for (const step of SETUP_STEPS) {
    if (Object.keys(validateStep(step, values)).length > 0) return step;
  }
  return null;
}

/** The earliest step that owns one of these fields (API errors). */
export function stepForErrors(errors: SetupFieldErrors): SetupStep | null {
  for (const step of SETUP_STEPS) {
    if (STEP_FIELDS[step].some((f) => errors[f])) return step;
  }
  return null;
}

/**
 * Only the flow's own fields; the API leaves the rest unchanged.
 * Call after validation: department must be chosen.
 */
export function toOnboardingInput(values: SetupValues): OnboardingInput {
  if (values.department === "")
    throw new Error("toOnboardingInput: department not chosen");
  return {
    displayName: values.displayName.trim(),
    department: departmentForApi(values.department),
  };
}

/**
 * Thai text for the API's known validation messages (docs/api/camper.md);
 * anything else is shown as the API sent it.
 */
export function localizeFieldError(
  field: EditableProfileField,
  message: string,
): string {
  const empty = /cannot be empty|is required/i.test(message);
  const tooLong = /at most/i.test(message);
  if (field === "displayName") {
    if (empty) return MESSAGES.displayNameRequired;
    if (tooLong) return MESSAGES.displayNameTooLong;
  }
  // The list fits the API's rules, so any department error means the value
  // isn't one of ours (e.g. a stale draft).
  if (field === "department") return MESSAGES.departmentInvalid;
  return message;
}

// ---- Resume draft ----

/** localStorage key; one draft per camper so a shared device can't mix them. */
export const draftStorageKey = (camperId: string) =>
  `lg26:setup-draft:${camperId}`;

export type SetupDraft = { step: SetupStep; values: SetupValues };

const isStep = (v: unknown): v is SetupStep =>
  typeof v === "string" && (SETUP_STEPS as ReadonlyArray<string>).includes(v);

/**
 * Parses a stored draft; null for anything missing or malformed. A draft
 * from before the department step, or with a department no longer in the
 * list, keeps its name and asks for the department again.
 */
export function parseDraft(raw: string | null): SetupDraft | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { step, values } = data as { step?: unknown; values?: unknown };
  if (!isStep(step) || typeof values !== "object" || values === null)
    return null;
  const v = values as Record<string, unknown>;
  if (typeof v.displayName !== "string") return null;
  const department = isDepartmentChoice(v.department) ? v.department : "";
  return { step, values: { displayName: v.displayName, department } };
}

/**
 * Where the flow starts: the saved draft if there is one, else what the
 * server already has (prefilling the name with the nickname). A department
 * outside the list, or none, starts unchosen: null can't tell "ยังไม่ทราบ"
 * from never answered. The step is never past the first invalid one, so
 * resuming can't skip validation.
 */
export function initialSetupState(
  profile: Pick<CamperProfile, "displayName" | "nickname" | "department">,
  draft: SetupDraft | null,
): SetupDraft {
  const values: SetupValues = draft?.values ?? {
    displayName: profile.displayName ?? profile.nickname ?? "",
    department: isDepartment(profile.department) ? profile.department : "",
  };
  const wanted = draft?.step ?? SETUP_STEPS[0];
  const invalid = firstInvalidStep(values);
  const step =
    invalid !== null &&
    SETUP_STEPS.indexOf(invalid) < SETUP_STEPS.indexOf(wanted)
      ? invalid
      : wanted;
  return { step, values };
}
