"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useRecheckSessionOn401 } from "@/hooks/useProfile";
import { shouldRetry, type ApiError } from "@/lib/api/request";
import { wasteSortingApi } from "@/lib/api/waste-sorting";
import type {
  PlaysResponse,
  StartAttemptResponse,
} from "@/types/waste-sorting";

/** Includes the camper id, so the next camper on this device loads their own. */
function usePlaysQueryKey() {
  const { user } = useAuth();
  const camperId = user?.role === "camper" ? user.id : null;
  return ["waste-sorting", "plays", camperId] as const;
}

/**
 * Plays left today: `{ data, isPending, isLoadingError, refetch }`.
 * Loads again every minute, so the number is back to 3 after midnight without
 * the camper doing anything.
 */
export function usePlays() {
  const queryKey = usePlaysQueryKey();
  const [, , camperId] = queryKey;

  const query = useQuery<PlaysResponse, ApiError>({
    queryKey,
    queryFn: () => wasteSortingApi.getPlays(),
    enabled: camperId !== null,
    staleTime: 0,
    refetchInterval: 60 * 1000,
    retry: shouldRetry,
  });
  useRecheckSessionOn401(query.error);
  return query;
}

/**
 * Starts a round on the server. Pass the same id until it succeeds: if only
 * the answer got lost, the server returns that round instead of using another
 * play.
 */
export function useStartAttempt() {
  const queryClient = useQueryClient();
  const queryKey = usePlaysQueryKey();

  const mutation = useMutation<StartAttemptResponse, ApiError, string>({
    mutationFn: (startRequestId) =>
      wasteSortingApi.startAttempt({ startRequestId }),
    // Fail when offline instead of waiting on the countdown forever.
    networkMode: "always",
    retry: shouldRetry,
    // Short, because the round may already be running on the server.
    retryDelay: 500,
    onSettled: () => void queryClient.invalidateQueries({ queryKey }),
  });
  useRecheckSessionOn401(mutation.error);
  return mutation;
}
