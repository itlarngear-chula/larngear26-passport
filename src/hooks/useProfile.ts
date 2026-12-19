"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { authQueryKey } from "@/components/providers/AuthProvider";
import { useAuth } from "@/hooks/useAuth";
import { camperApi } from "@/lib/api/camper";
import { ApiError, shouldRetry } from "@/lib/api/request";
import type {
  AvatarUploadResponse,
  CamperProfileResponse,
  OnboardingInput,
  ProfileUpdate,
} from "@/types/camper";
import { houseMembersQueryKey } from "./useHouse";

export const profileQueryKey = ["camper", "profile"] as const;

/** Fetch only for a signed-in camper; admins and guests would get 401/403. */
export function useIsCamper(): boolean {
  const { status, role } = useAuth();
  return status === "authenticated" && role === "camper";
}

/**
 * A 401 from these endpoints means the session is gone. Re-check /me so
 * useAuth() reports it (status, and error for SESSION_EXPIRED).
 */
export function useRecheckSessionOn401(error: unknown) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (error instanceof ApiError && error.status === 401)
      void queryClient.invalidateQueries({ queryKey: authQueryKey });
  }, [error, queryClient]);
}

/**
 * The signed-in camper's profile and house summary.
 * `{ data, isLoading, error, refetch }`; `error` is an ApiError
 * (see getApiErrorMessage).
 */
export function useProfile() {
  const enabled = useIsCamper();
  const query = useQuery<CamperProfileResponse, ApiError>({
    queryKey: profileQueryKey,
    queryFn: () => camperApi.getProfile(),
    enabled,
    retry: shouldRetry,
  });
  useRecheckSessionOn401(query.error);
  return query;
}

function useProfileMutation<TBody>(
  save: (body: TBody) => Promise<CamperProfileResponse>,
) {
  const queryClient = useQueryClient();
  const mutation = useMutation<CamperProfileResponse, ApiError, TBody>({
    mutationFn: save,
    // Offline, fail and tell the camper instead of pausing the form.
    networkMode: "always",
    onSuccess: (data) => {
      queryClient.setQueryData(profileQueryKey, data);
      // displayName/avatar show up in the house member list too.
      void queryClient.invalidateQueries({ queryKey: houseMembersQueryKey });
    },
  });
  useRecheckSessionOn401(mutation.error);
  return mutation;
}

/**
 * PATCH the profile. On VALIDATION_ERROR, pass `error` to
 * toProfileFormErrors() for per-field messages.
 */
export function useUpdateProfile() {
  return useProfileMutation<ProfileUpdate>((body) =>
    camperApi.updateProfile(body),
  );
}

/**
 * Upload a profile picture (a Blob from prepareAvatarImage()). The API saves
 * it as the avatar at once, so the cached profile is updated to match.
 */
export function useUploadAvatar() {
  const queryClient = useQueryClient();
  const mutation = useMutation<AvatarUploadResponse, ApiError, Blob>({
    mutationFn: (image) => camperApi.uploadAvatar(image),
    networkMode: "always",
    onSuccess: ({ avatarKey }) => {
      queryClient.setQueryData<CamperProfileResponse>(
        profileQueryKey,
        (old) => old && { ...old, profile: { ...old.profile, avatarKey } },
      );
      void queryClient.invalidateQueries({ queryKey: houseMembersQueryKey });
    },
  });
  useRecheckSessionOn401(mutation.error);
  return mutation;
}

/** Finish setup (sets onboardingCompleted). Same error handling as above. */
export function useCompleteOnboarding() {
  return useProfileMutation<OnboardingInput>((body) =>
    camperApi.completeOnboarding(body),
  );
}
