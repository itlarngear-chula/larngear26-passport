"use client";

import {
  skipToken,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { messagesApi, toTreeData, type TreeData } from "@/lib/api/messages";
import { shouldRetry, type ApiError } from "@/lib/api/request";
import { thaiDay } from "@/lib/thai-day";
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

const postedDayQueryKey = (camperId: string | null) =>
  ["messages", "posted-day", camperId] as const;

/** Remembers that the camper has used today's post. */
export function rememberPostedToday(
  queryClient: QueryClient,
  camperId: string | null,
) {
  queryClient.setQueryData<string>(postedDayQueryKey(camperId), thaiDay());
}

/**
 * Whether the camper is known to have used today's post, even when the tree
 * has no own message: one deleted by an Admin is hidden but still counts.
 * The API does not report that, so this is only known once this tab has seen
 * the message, posted it, or got RATE_LIMITED.
 */
export function useKnownPostedToday(): boolean {
  const [, , camperId] = useTreeQueryKey();
  const { data: postedDay } = useQuery<string>({
    queryKey: postedDayQueryKey(camperId),
    queryFn: skipToken,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return postedDay === thaiDay();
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
  const queryClient = useQueryClient();

  return useQuery<TreeResponse, ApiError, TreeData, typeof queryKey>({
    queryKey,
    queryFn: async () => {
      const tree = await messagesApi.getTree();
      if (tree.messages.some((m) => m.isOwn))
        rememberPostedToday(queryClient, camperId);
      return tree;
    },
    select: toTreeData,
    enabled: camperId !== null,
    // Every load picks new messages, so load again only when the camper asks.
    staleTime: Infinity,
    retry: shouldRetry,
  });
}
