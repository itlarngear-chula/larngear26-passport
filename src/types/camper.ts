/**
 * Wire types for /api/camper/*. Mirrors docs/api/camper.md (IT-02-BE-02).
 * If the contract changes, update this file; the client, hooks and mocks
 * derive from it.
 */

/** Length limits enforced by the API (and the DB CHECK constraints). */
export const PROFILE_LIMITS = {
  displayNameMax: 50,
  avatarKeyMax: 128,
  departmentMax: 100,
  bioMax: 150,
} as const;

/** The only fields a camper may write. Anything else is VALIDATION_ERROR. */
export const EDITABLE_PROFILE_FIELDS = [
  "displayName",
  "avatarKey",
  "department",
  "bio",
] as const;

export type EditableProfileField = (typeof EDITABLE_PROFILE_FIELDS)[number];

export type CamperProfile = {
  /** campers.id */
  id: string;
  lgId: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  /** null until onboarding sets it. */
  displayName: string | null;
  /** e.g. "preset:dog-1" */
  avatarKey: string | null;
  department: string | null;
  /**
   * Missing until the API supports it (only the mock has it today); null when
   * the camper has not written one.
   */
  bio?: string | null;
  onboardingCompleted: boolean;
  /** ISO timestamp, null while onboarding is incomplete. */
  onboardingCompletedAt: string | null;
};

/** The house summary embedded in the profile response. */
export type CamperHouseSummary = {
  id: string;
  name: string;
  /** Hex, e.g. "#RRGGBB". */
  color: string | null;
  themeKey: string | null;
};

/** 200 from GET/PATCH /api/camper/profile and POST /onboarding/complete. */
export type CamperProfileResponse = {
  profile: CamperProfile;
  /** null when the camper has no house yet. */
  house: CamperHouseSummary | null;
};

/**
 * PATCH /api/camper/profile body. At least one field.
 * displayName: trimmed, 1-50 chars. avatarKey: null or 1-128 chars.
 * department: null or up to 100 chars; a blank string clears it to null.
 * bio: null or up to 150 chars. Send it only if the profile has a `bio`.
 */
export type ProfileUpdate = {
  displayName?: string;
  avatarKey?: string | null;
  department?: string | null;
  bio?: string | null;
};

/** 200 from POST /api/camper/avatar (docs/api/avatar.md). */
export type AvatarUploadResponse = {
  /** Already saved as the camper's avatar_key. */
  avatarKey: string;
  avatarUrl: string;
};

/** POST /api/camper/onboarding/complete body. displayName is required. */
export type OnboardingInput = {
  displayName: string;
  avatarKey?: string | null;
  department?: string | null;
};
