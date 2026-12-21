"use client";

import { useQuery } from "@tanstack/react-query";
import { getMyWrap } from "@/lib/api/wrap";
import { WrapApiError, type MyWrapResponse } from "@/types/wrap";

export const wrapQueryKeys = {
  all: ["wrap"] as const,
  me: () => [...wrapQueryKeys.all, "me"] as const,
  adminList: () => [...wrapQueryKeys.all, "admin", "list"] as const,
  adminHouse: (houseId: string) =>
    [...wrapQueryKeys.all, "admin", "house", houseId] as const,
};

/**
 * Matches the AuthProvider meQuery retry policy: never retry 4xx client errors;
 * allow one retry for transient network or 5xx failures.
 */
export function shouldRetryWrapQuery(
  failureCount: number,
  error: WrapApiError | Error,
): boolean {
  if (failureCount >= 1) return false;
  if (
    error instanceof WrapApiError &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }
  return true;
}

export interface UseMyWrapResult {
  data: MyWrapResponse | undefined;
  isLoading: boolean;
  error: WrapApiError | Error | null;
  refetch: () => Promise<unknown>;
}

/**
 * Fetches the authenticated camper's published house Wrap (`GET /api/wrap/me`
 * or mock fixture when `NEXT_PUBLIC_WRAP_MOCK` is enabled).
 */
export function useMyWrap(options?: { enabled?: boolean }): UseMyWrapResult {
  const query = useQuery({
    queryKey: wrapQueryKeys.me(),
    queryFn: getMyWrap,
    enabled: options?.enabled ?? true,
    staleTime: 5 * 60 * 1000,
    // The API owns the opening gate. Recheck a closed Wrap periodically so a
    // camper already on Home sees it once it opens, without using device time.
    refetchInterval: (query) =>
      query.state.data?.status === "ready" ||
      query.state.data?.status === "no_house"
        ? false
        : 60 * 1000,
    refetchOnWindowFocus: true,
    retry: shouldRetryWrapQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
