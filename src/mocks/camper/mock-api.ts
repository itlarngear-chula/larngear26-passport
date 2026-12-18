import { ApiError, type ValidationDetails } from "@/lib/api/request";
import {
  EDITABLE_PROFILE_FIELDS,
  PROFILE_LIMITS,
  type AvatarUploadResponse,
  type CamperProfile,
  type CamperProfileResponse,
  type OnboardingInput,
  type ProfileUpdate,
} from "@/types/camper";
import {
  HOUSE_MEMBERS_DEFAULT_LIMIT,
  HOUSE_MEMBERS_MAX_LIMIT,
  HOUSE_MEMBERS_MAX_OFFSET,
  type HouseDetail,
  type HouseMember,
  type HouseMembersParams,
  type HouseMembersResponse,
} from "@/types/house";
import { isMockAuth } from "@/lib/auth/mock";
import {
  ALLOWED_AVATAR_MIMES,
  AVATAR_UPLOAD_MAX_BYTES,
  buildStorageAvatarKey,
  resolveAvatarUrl,
} from "@/lib/camper/avatar-keys";
import { getFixture, isMockScenario, type MockScenario } from "./fixtures";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export type CamperMockOptions = {
  scenario: MockScenario;
  latencyMs?: number;
  /** Keeps profile edits across reloads. Omit for in-memory only. */
  storage?: Storage | null;
};

const STORAGE_PREFIX = "lg26:mock-profile:";

const blank = (s: string) => /^[\s​﻿]*$/u.test(s);

/** Same rules and messages as the real PATCH handler. */
function validatePatch(
  input: Record<string, unknown>,
):
  | { ok: true; patch: Partial<CamperProfile> }
  | { ok: false; details: ValidationDetails } {
  const details: ValidationDetails = {};
  const patch: Partial<CamperProfile> = {};
  const allowed = new Set<string>(EDITABLE_PROFILE_FIELDS);

  for (const key of Object.keys(input)) {
    if (!allowed.has(key))
      details[key] = `Field "${key}" is read-only or not supported.`;
  }

  if ("displayName" in input) {
    const raw = input.displayName;
    if (typeof raw !== "string") {
      details.displayName = "Display name must be a string.";
    } else if (blank(raw.trim())) {
      details.displayName = "Display name cannot be empty.";
    } else if (raw.trim().length > PROFILE_LIMITS.displayNameMax) {
      details.displayName = `Display name must be at most ${PROFILE_LIMITS.displayNameMax} characters.`;
    } else {
      patch.displayName = raw.trim();
    }
  }

  if ("avatarKey" in input) {
    const raw = input.avatarKey;
    if (raw === null) patch.avatarKey = null;
    else if (typeof raw !== "string")
      details.avatarKey = "Avatar key must be a string or null.";
    else if (blank(raw.trim()))
      details.avatarKey = "Avatar key cannot be empty.";
    else if (raw.trim().length > PROFILE_LIMITS.avatarKeyMax)
      details.avatarKey = `Avatar key must be at most ${PROFILE_LIMITS.avatarKeyMax} characters.`;
    else patch.avatarKey = raw.trim();
  }

  if ("department" in input) {
    const raw = input.department;
    if (raw === null) patch.department = null;
    else if (typeof raw !== "string")
      details.department = "Department must be a string or null.";
    else if (blank(raw.trim())) patch.department = null;
    else if (raw.trim().length > PROFILE_LIMITS.departmentMax)
      details.department = `Department must be at most ${PROFILE_LIMITS.departmentMax} characters.`;
    else patch.department = raw.trim();
  }

  // Not in the real API yet: these are the rules proposed for it.
  if ("bio" in input) {
    const raw = input.bio;
    if (raw === null) patch.bio = null;
    else if (typeof raw !== "string")
      details.bio = "Bio must be a string or null.";
    else if (blank(raw.trim())) patch.bio = null;
    else if (raw.trim().length > PROFILE_LIMITS.bioMax)
      details.bio = `Bio must be at most ${PROFILE_LIMITS.bioMax} characters.`;
    else patch.bio = raw.trim();
  }

  if (Object.keys(details).length > 0) return { ok: false, details };
  if (Object.keys(patch).length === 0)
    return {
      ok: false,
      details: { _body: "Provide at least one editable field to update." },
    };
  return { ok: true, patch };
}

function invalid(details: ValidationDetails): ApiError {
  return new ApiError("VALIDATION_ERROR", 400, { details });
}

/** Strict integer parse within [min, max], like the real query parser. */
function readInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number | null {
  if (value === undefined) return fallback;
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
}

/** Same order as the API: displayName ascending, nulls last, then id. */
function byDisplayName(a: HouseMember, b: HouseMember): number {
  if (a.displayName !== b.displayName) {
    if (a.displayName === null) return 1;
    if (b.displayName === null) return -1;
    return a.displayName < b.displayName ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * In-browser stand-in for /api/camper/* and /api/houses/me*. Same shapes,
 * validation and error codes as the real endpoints.
 */
export function createCamperMock({
  scenario,
  latencyMs = 300,
  storage = null,
}: CamperMockOptions) {
  const fixture = getFixture(scenario);
  const storageKey = STORAGE_PREFIX + scenario;

  const delay = () =>
    latencyMs > 0
      ? new Promise((r) => setTimeout(r, latencyMs))
      : Promise.resolve();

  function loadProfile(): CamperProfile {
    const raw = storage?.getItem(storageKey);
    if (raw) {
      try {
        return { ...fixture.profile, ...(JSON.parse(raw) as CamperProfile) };
      } catch {
        // Corrupt entry: fall back to the fixture.
      }
    }
    return { ...fixture.profile };
  }

  let profile = loadProfile();

  function saveProfile(next: CamperProfile) {
    profile = next;
    storage?.setItem(storageKey, JSON.stringify(next));
  }

  async function start() {
    await delay();
    if (fixture.fail) throw new ApiError("INTERNAL_ERROR", 500);
  }

  function response(): CamperProfileResponse {
    const h = fixture.house;
    return {
      profile: { ...profile },
      house: h && {
        id: h.id,
        name: h.name,
        color: h.color,
        themeKey: h.themeKey,
      },
    };
  }

  function allMembers(): Array<HouseMember> {
    if (!fixture.house || !fixture.listMembers) return [];
    const self: HouseMember = {
      id: profile.id,
      displayName: profile.displayName,
      avatarKey: profile.avatarKey,
    };
    return [self, ...fixture.housemates].sort(byDisplayName);
  }

  const camperApi = {
    async getProfile(): Promise<CamperProfileResponse> {
      await start();
      return response();
    },

    async updateProfile(body: ProfileUpdate): Promise<CamperProfileResponse> {
      await start();
      const result = validatePatch(body as Record<string, unknown>);
      if (!result.ok) throw invalid(result.details);
      saveProfile({ ...profile, ...result.patch });
      return response();
    },

    async completeOnboarding(
      body: OnboardingInput,
    ): Promise<CamperProfileResponse> {
      await start();
      if (!("displayName" in body))
        throw invalid({
          displayName: "Display name is required to complete setup.",
        });
      const result = validatePatch(body as Record<string, unknown>);
      if (!result.ok) throw invalid(result.details);
      saveProfile({
        ...profile,
        ...result.patch,
        onboardingCompleted: true,
        onboardingCompletedAt:
          profile.onboardingCompletedAt ?? new Date().toISOString(),
      });
      return response();
    },

    /**
     * Same checks as the real endpoint, by declared type rather than magic
     * bytes. No storage here, so the returned URL won't load: the setup
     * flow shows its local preview instead.
     */
    async uploadAvatar(image: Blob): Promise<AvatarUploadResponse> {
      await start();
      if (image.size === 0)
        throw new ApiError("VALIDATION_ERROR", 400, {
          message: "Avatar image file is empty.",
        });
      if (image.size > AVATAR_UPLOAD_MAX_BYTES)
        throw new ApiError("PAYLOAD_TOO_LARGE", 413);
      if (!(ALLOWED_AVATAR_MIMES as ReadonlyArray<string>).includes(image.type))
        throw new ApiError("VALIDATION_ERROR", 400, {
          message: "Avatar must be a valid JPEG, PNG, or WebP image.",
        });
      const avatarKey = buildStorageAvatarKey(profile.id);
      saveProfile({ ...profile, avatarKey });
      return {
        avatarKey,
        avatarUrl: resolveAvatarUrl(avatarKey, "https://mock.supabase.test"),
      };
    },
  };

  const houseApi = {
    async getMyHouse(): Promise<HouseDetail | null> {
      await start();
      return fixture.house && { ...fixture.house };
    },

    async getHouseMembers(
      params: HouseMembersParams = {},
    ): Promise<HouseMembersResponse> {
      await start();
      const limit = readInt(
        params.limit,
        HOUSE_MEMBERS_DEFAULT_LIMIT,
        1,
        HOUSE_MEMBERS_MAX_LIMIT,
      );
      const offset = readInt(params.offset, 0, 0, HOUSE_MEMBERS_MAX_OFFSET);
      const details: ValidationDetails = {};
      if (limit === null)
        details.limit = `Limit must be between 1 and ${HOUSE_MEMBERS_MAX_LIMIT}.`;
      if (offset === null)
        details.offset = `Offset must be between 0 and ${HOUSE_MEMBERS_MAX_OFFSET}.`;
      if (limit === null || offset === null) throw invalid(details);

      const all = allMembers();
      const hasMore = offset + limit < all.length;
      return {
        members: all.slice(offset, offset + limit),
        pagination: {
          limit,
          offset,
          total: all.length,
          hasMore,
          nextOffset: hasMore ? offset + limit : null,
        },
        hasHouse: fixture.house !== null,
      };
    },
  };

  return { camperApi, houseApi };
}

/**
 * Camper/house mock, set with NEXT_PUBLIC_CAMPER_MOCK to one of
 * MOCK_SCENARIOS (see fixtures.ts). When unset, it follows
 * NEXT_PUBLIC_AUTH_MOCK: auth mock on means the "normal" scenario.
 * Never on in production builds.
 *
 * It can run with the real auth API too, e.g. before the camper endpoints
 * are deployed. The hooks still only fetch for a signed-in camper.
 */
const FLAG = process.env.NEXT_PUBLIC_CAMPER_MOCK;

export const camperMockScenario: MockScenario | null =
  process.env.NODE_ENV === "production"
    ? null
    : isMockScenario(FLAG)
      ? FLAG
      : isMockAuth
        ? "normal"
        : null;

/** One shared instance, so a profile edit shows up in the member list. */
export const camperMock =
  camperMockScenario === null
    ? null
    : createCamperMock({
        scenario: camperMockScenario,
        storage: typeof window === "undefined" ? null : window.localStorage,
      });
