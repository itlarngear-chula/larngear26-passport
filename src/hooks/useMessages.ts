"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { messagesApi, toTreeData, type TreeData } from "@/lib/api/messages";
import { shouldRetry, type ApiError } from "@/lib/api/request";
import type { TreeResponse } from "@/types/message";

/**
 * Cache key of the signed-in camper's tree. It includes the camper id because
 * a login after an expired session keeps the old cache, and the next camper
 * must not see the previous camper's message as their own.
 */
export function useTreeQueryKey() {
  const { user } = useAuth();
  const camperId = user?.role === "camper" ? user.id : null;
  return ["messages", "tree", camperId] as const;
}

/**
 * Today's Christmas tree: `{ data, isLoading, error, refetch }`.
 * Call `refetch()` for the Refresh button; `isFetching` is true meanwhile.
 * Only loads for a signed-in camper. While the session is still being checked,
 * `isLoading` is false and there is no data, so a page should also show its
 * loading state while `useAuth().status` is "loading".
 */
export function useTree() {
  const queryKey = useTreeQueryKey();
  const [, , camperId] = queryKey;

  return useQuery<TreeResponse, ApiError, TreeData, typeof queryKey>({
    queryKey,
    queryFn: () => messagesApi.getTree(),
    select: toTreeData,
    enabled: camperId !== null,
    // Every load picks new messages, so load again only when the camper asks.
    staleTime: Infinity,
    retry: shouldRetry,
    // Offline, fail and tell the camper instead of waiting silently.
    networkMode: "always",
  });
}
