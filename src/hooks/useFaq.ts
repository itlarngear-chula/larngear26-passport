"use client";

import { useQuery } from "@tanstack/react-query";
import { getFaqs } from "@/lib/api/faq";
import { FaqApiError, type AdminFaqListQuery } from "@/types/faq";

export const FAQ_QUERY_KEYS = {
  camperAll: ["faq", "camper"] as const,
  camperList: (q?: string) => ["faq", "camper", q?.trim() ?? ""] as const,
  adminAll: ["faq", "admin"] as const,
  adminList: (query: AdminFaqListQuery) =>
    ["faq", "admin", "list", query] as const,
  adminCategories: (includeDeleted = false) =>
    ["faq", "admin", "categories", includeDeleted] as const,
};

/**
 * Skip retries on 4xx client errors; retry transient 5xx / network errors once.
 */
export function shouldRetryFaqQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (
    error instanceof FaqApiError &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }
  return failureCount < 1;
}

/**
 * Camper FAQ hook: cached for 60s (matching `Cache-Control: max-age=60`) and
 * revalidates on window focus.
 */
export function useFaqs(q?: string) {
  const query = useQuery({
    queryKey: FAQ_QUERY_KEYS.camperList(q),
    queryFn: () => getFaqs(q),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    retry: shouldRetryFaqQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
