"use client";

import { useQuery } from "@tanstack/react-query";
import { leaderboardApi } from "@/lib/api/leaderboard";
import { type ApiError, shouldRetry } from "@/lib/api/request";
import type { LeaderboardResponse } from "@/types/leaderboard";
import { useIsCamper, useRecheckSessionOn401 } from "./useProfile";

export const leaderboardQueryKey = ["leaderboard"] as const;

/** 5 s poll + the API's 3 s cache keeps a change under the ~10 s AC. */
export const LEADERBOARD_POLL_MS = 5_000;

/**
 * The house ranking, refetched every 5 s while the tab is visible (TanStack
 * pauses the interval in background tabs). A failed refetch keeps `data`.
 */
export function useLeaderboard() {
  const enabled = useIsCamper();
  const query = useQuery<LeaderboardResponse, ApiError>({
    queryKey: leaderboardQueryKey,
    queryFn: () => leaderboardApi.getLeaderboard(),
    enabled,
    refetchInterval: LEADERBOARD_POLL_MS,
    retry: shouldRetry,
  });
  useRecheckSessionOn401(query.error);
  return query;
}
