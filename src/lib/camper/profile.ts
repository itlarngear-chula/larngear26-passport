import { NextResponse } from "next/server";
import { AUTH_NO_STORE } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import type { ApiErrorBody } from "@/lib/auth/types";
import { removeUnusedCamperAvatar } from "./avatar";

export const PROFILE_LIMITS = {
  displayNameMax: 50,
  avatarKeyMax: 128,
  departmentMax: 100,
  bioMax: 150,
} as const;

export const EDITABLE_PROFILE_FIELDS = [
  "displayName",
  "avatarKey",
  "department",
  "bio",
] as const;

export interface CamperHouseSummary {
  id: string;
  name: string;
  color: string | null;
  themeKey: string | null;
}

export interface CamperProfile {
  id: string;
  lgId: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  displayName: string | null;
  avatarKey: string | null;
  department: string | null;
  bio: string | null;
  onboardingCompleted: boolean;
  onboardingCompletedAt: string | null;
}

export interface CamperProfileResponse {
  profile: CamperProfile;
  house: CamperHouseSummary | null;
}

export interface ProfileDbPatch {
  display_name?: string | null;
  avatar_key?: string | null;
  department?: string | null;
  bio?: string | null;
}

export type ValidationResult<T> =
  { ok: true; value: T } | { ok: false; details: Record<string, string> };

const UNICODE_BLANK_RE = /^[\s\u200B\uFEFF]*$/u;

function isBlank(value: string): boolean {
  return UNICODE_BLANK_RE.test(value);
}

export function validationErrorResponse(details: Record<string, string>) {
  return NextResponse.json(
    {
      error: {
        code: "VALIDATION_ERROR",
        details,
      },
    } satisfies ApiErrorBody,
    { status: 400, headers: AUTH_NO_STORE },
  );
}

/**
 * Validates `PATCH /api/camper/profile` JSON body.
 * Rejects any unknown or read-only field (e.g. `lgId`, `houseId`, `id`,
 * `onboardingCompletedAt`) so read-only columns can never be modified.
 */
export function validateProfilePatch(
  body: unknown,
): ValidationResult<ProfileDbPatch> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const input = body as Record<string, unknown>;
  const details: Record<string, string> = {};
  const allowed = new Set<string>(EDITABLE_PROFILE_FIELDS);

  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      details[key] = `Field "${key}" is read-only or not supported.`;
    }
  }

  const patch: ProfileDbPatch = {};

  if ("displayName" in input) {
    const raw = input.displayName;
    if (typeof raw !== "string") {
      details.displayName = "Display name must be a string.";
    } else {
      const trimmed = raw.trim();
      if (isBlank(trimmed)) {
        details.displayName = "Display name cannot be empty.";
      } else if (trimmed.length > PROFILE_LIMITS.displayNameMax) {
        details.displayName = `Display name must be at most ${PROFILE_LIMITS.displayNameMax} characters.`;
      } else {
        patch.display_name = trimmed;
      }
    }
  }

  if ("avatarKey" in input) {
    const raw = input.avatarKey;
    if (raw === null) {
      patch.avatar_key = null;
    } else if (typeof raw !== "string") {
      details.avatarKey = "Avatar key must be a string or null.";
    } else {
      const trimmed = raw.trim();
      if (isBlank(trimmed)) {
        details.avatarKey = "Avatar key cannot be empty.";
      } else if (trimmed.length > PROFILE_LIMITS.avatarKeyMax) {
        details.avatarKey = `Avatar key must be at most ${PROFILE_LIMITS.avatarKeyMax} characters.`;
      } else {
        patch.avatar_key = trimmed;
      }
    }
  }

  if ("department" in input) {
    const raw = input.department;
    if (raw === null) {
      patch.department = null;
    } else if (typeof raw !== "string") {
      details.department = "Department must be a string or null.";
    } else {
      const trimmed = raw.trim();
      if (isBlank(trimmed)) {
        patch.department = null;
      } else if (trimmed.length > PROFILE_LIMITS.departmentMax) {
        details.department = `Department must be at most ${PROFILE_LIMITS.departmentMax} characters.`;
      } else {
        patch.department = trimmed;
      }
    }
  }

  if ("bio" in input) {
    const raw = input.bio;
    if (raw === null) {
      patch.bio = null;
    } else if (typeof raw !== "string") {
      details.bio = "Bio must be a string or null.";
    } else {
      const trimmed = raw.trim();
      if (isBlank(trimmed)) {
        patch.bio = null;
      } else if (trimmed.length > PROFILE_LIMITS.bioMax) {
        details.bio = `Bio must be at most ${PROFILE_LIMITS.bioMax} characters.`;
      } else if (trimmed.includes("\0")) {
        // Postgres text cannot store NUL, so reject it here instead of a 500.
        details.bio = "Bio contains an unsupported character.";
      } else {
        patch.bio = trimmed;
      }
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  if (Object.keys(patch).length === 0) {
    return {
      ok: false,
      details: { _body: "Provide at least one editable field to update." },
    };
  }

  return { ok: true, value: patch };
}

/**
 * Validates `POST /api/camper/onboarding/complete` JSON body.
 * Requires `displayName`; `avatarKey` and `department` are optional.
 */
export function validateOnboardingInput(
  body: unknown,
): ValidationResult<ProfileDbPatch> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const input = body as Record<string, unknown>;
  if (!("displayName" in input)) {
    return {
      ok: false,
      details: { displayName: "Display name is required to complete setup." },
    };
  }

  return validateProfilePatch(input);
}

export interface CamperProfileDbRow {
  id: string;
  lg_id: string;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  display_name: string | null;
  avatar_key: string | null;
  department: string | null;
  bio: string | null;
  onboarding_completed_at: string | null;
  house: {
    id: string;
    name: string;
    color: string | null;
    theme_key: string | null;
  } | null;
}

export function mapCamperProfileRow(
  row: CamperProfileDbRow,
): CamperProfileResponse {
  return {
    profile: {
      id: row.id,
      lgId: row.lg_id,
      firstName: row.first_name,
      lastName: row.last_name,
      nickname: row.nickname,
      displayName: row.display_name,
      avatarKey: row.avatar_key,
      department: row.department,
      bio: row.bio,
      onboardingCompleted: row.onboarding_completed_at !== null,
      onboardingCompletedAt: row.onboarding_completed_at,
    },
    house: row.house
      ? {
          id: row.house.id,
          name: row.house.name,
          color: row.house.color,
          themeKey: row.house.theme_key,
        }
      : null,
  };
}

const PROFILE_SELECT =
  "id,lg_id,first_name,last_name,nickname,display_name,avatar_key,department,bio,onboarding_completed_at,house:houses(id,name,color,theme_key)";

export async function fetchCamperProfile(
  camperId: string,
  database = authDatabase(),
): Promise<CamperProfileResponse | null> {
  const { data, error } = await database
    .from("campers")
    .select(PROFILE_SELECT)
    .eq("id", camperId)
    .maybeSingle();

  if (error) throw new Error("Could not load camper profile");
  if (!data) return null;
  return mapCamperProfileRow(data as unknown as CamperProfileDbRow);
}

export async function updateCamperProfile(
  camperId: string,
  patch: ProfileDbPatch & { onboarding_completed_at?: string },
  database = authDatabase(),
): Promise<CamperProfileResponse | null> {
  const { data, error } = await database
    .from("campers")
    .update(patch)
    .eq("id", camperId)
    .select(PROFILE_SELECT)
    .maybeSingle();

  if (error) throw new Error("Could not update camper profile");
  if (!data) return null;
  if (patch.avatar_key !== undefined)
    await removeUnusedCamperAvatar(camperId, patch.avatar_key, database);
  return mapCamperProfileRow(data as unknown as CamperProfileDbRow);
}
