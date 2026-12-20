"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMyBadges, scanBadge } from "@/lib/api/badges";
import {
  BadgeApiError,
  type CamperBadgeCollectionResponse,
  type ScanBadgeRequest,
} from "@/types/badges";

export const badgeQueryKeys = {
  all: ["badges"] as const,
  me: () => [...badgeQueryKeys.all, "me"] as const,
  adminBooths: () => [...badgeQueryKeys.all, "admin", "booths"] as const,
  adminSummary: () => [...badgeQueryKeys.all, "admin", "summary"] as const,
};

export function shouldRetryBadgeQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof BadgeApiError) {
    if (error.status !== null && error.status >= 400 && error.status < 500) {
      return false;
    }
  }
  return true;
}

export interface UseMyBadgesResult {
  data: CamperBadgeCollectionResponse | undefined;
  /** The first load only. */
  isLoading: boolean;
  /** Any load, also a retry after an error. */
  isFetching: boolean;
  error: BadgeApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useMyBadges(): UseMyBadgesResult {
  const query = useQuery<CamperBadgeCollectionResponse, BadgeApiError | Error>({
    queryKey: badgeQueryKeys.me(),
    queryFn: getMyBadges,
    retry: shouldRetryBadgeQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useScanBadge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ScanBadgeRequest) => scanBadge(input),
    onSuccess: (result) => {
      if (
        result.status === "success" ||
        result.status === "already_collected"
      ) {
        void queryClient.invalidateQueries({ queryKey: badgeQueryKeys.me() });
      }
    },
  });
}
