import { camperMock } from "@/mocks/camper/mock-api";
import {
  EDITABLE_PROFILE_FIELDS,
  type AvatarUploadResponse,
  type CamperProfileResponse,
  type EditableProfileField,
  type OnboardingInput,
  type ProfileUpdate,
} from "@/types/camper";
import { ApiError, apiRequest, getApiErrorMessage } from "./request";

// The whole page waits for the profile, so give up and offer a retry.
const LOAD_TIMEOUT_MS = 10_000;
// A save that never answers would lock the form, so give up after this long.
const SAVE_TIMEOUT_MS = 15_000;
// Longer, for a photo on slow camp Wi-Fi.
const UPLOAD_TIMEOUT_MS = 30_000;

const realCamperApi = {
  /** GET /api/camper/profile */
  getProfile(): Promise<CamperProfileResponse> {
    return apiRequest<CamperProfileResponse>("/api/camper/profile", {
      signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
    });
  },

  /** PATCH /api/camper/profile. Throws VALIDATION_ERROR with `details`. */
  updateProfile(body: ProfileUpdate): Promise<CamperProfileResponse> {
    return apiRequest<CamperProfileResponse>("/api/camper/profile", {
      method: "PATCH",
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    });
  },

  /** POST /api/camper/onboarding/complete. Throws VALIDATION_ERROR with `details`. */
  completeOnboarding(body: OnboardingInput): Promise<CamperProfileResponse> {
    return apiRequest<CamperProfileResponse>(
      "/api/camper/onboarding/complete",
      {
        method: "POST",
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
      },
    );
  },

  /**
   * POST /api/camper/avatar. Saves the image as the camper's avatar right
   * away. JPEG, PNG or WebP up to 2 MB: see prepareAvatarImage().
   */
  uploadAvatar(image: Blob): Promise<AvatarUploadResponse> {
    const form = new FormData();
    form.append("file", image, "avatar");
    return apiRequest<AvatarUploadResponse>("/api/camper/avatar", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });
  },
};

/** Typed client for /api/camper/*. Switches to the mock when the flag is set. */
export const camperApi: typeof realCamperApi =
  camperMock?.camperApi ?? realCamperApi;

/**
 * A failed profile/onboarding save, split for a form:
 * `fieldErrors` go next to their input; `formError` goes above or below the
 * form (unknown or read-only fields, a bad body, or a non-validation error).
 */
export type ProfileFormErrors = {
  fieldErrors: Partial<Record<EditableProfileField, string>>;
  formError: string | null;
};

const EDITABLE = new Set<string>(EDITABLE_PROFILE_FIELDS);

export function toProfileFormErrors(error: unknown): ProfileFormErrors {
  if (error === null || error === undefined)
    return { fieldErrors: {}, formError: null };

  if (!(error instanceof ApiError) || error.code !== "VALIDATION_ERROR")
    return { fieldErrors: {}, formError: getApiErrorMessage(error) };

  const fieldErrors: ProfileFormErrors["fieldErrors"] = {};
  const other: Array<string> = [];
  for (const [field, message] of Object.entries(error.details ?? {})) {
    if (EDITABLE.has(field))
      fieldErrors[field as EditableProfileField] = message;
    else other.push(message);
  }

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  return {
    fieldErrors,
    formError: other[0] ?? (hasFieldErrors ? null : getApiErrorMessage(error)),
  };
}
