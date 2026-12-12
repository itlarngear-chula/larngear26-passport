"use client";

import { useQuery } from "@tanstack/react-query";
import { getMyWrap } from "@/lib/api/wrap";
import type { MyWrapResponse, WrapApiError } from "@/types/wrap";

export const wrapQueryKeys = {
  all: ["wrap"] as const,
  me: () => [...wrapQueryKeys.all, "me"] as const,
  adminList: () => [...wrapQueryKeys.all, "admin", "list"] as const,
  adminHouse: (houseId: string) =>
    [...wrapQueryKeys.all, "admin", "house", houseId] as const,
};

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
  });

  return {
    data: query.data,
    isLoading: query.isPending,
    error: query.error,
    refetch: query.refetch,
  };
}
