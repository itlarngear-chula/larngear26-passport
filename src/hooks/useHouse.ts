"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { houseApi } from "@/lib/api/house";
import { type ApiError, shouldRetry } from "@/lib/api/request";
import {
  HOUSE_MEMBERS_DEFAULT_LIMIT,
  type HouseDetail,
  type HouseMember,
  type HouseMembersResponse,
} from "@/types/house";
import { useIsCamper, useRecheckSessionOn401 } from "./useProfile";

export const houseQueryKey = ["house", "me"] as const;
export const houseMembersQueryKey = ["house", "members"] as const;

/**
 * The signed-in camper's house. `data` is null when no house is assigned.
 * `{ data, isLoading, error, refetch }`.
 */
export function useHouse() {
  const enabled = useIsCamper();
  const query = useQuery<HouseDetail | null, ApiError>({
    queryKey: houseQueryKey,
    queryFn: () => houseApi.getMyHouse(),
    enabled,
    retry: shouldRetry,
  });
  useRecheckSessionOn401(query.error);
  return query;
}

export type HouseMembersData = {
  /** Every page loaded so far, in API order. */
  members: Array<HouseMember>;
  /** Members in the whole house, not just the loaded pages. */
  total: number;
  hasHouse: boolean;
};

/**
 * Housemates, a page at a time. `{ data, isLoading, error, refetch }` plus
 * `fetchNextPage` / `hasNextPage` / `isFetchingNextPage` for "load more" or
 * infinite scroll. `pageSize` is 1-50.
 */
export function useHouseMembers({
  pageSize = HOUSE_MEMBERS_DEFAULT_LIMIT,
}: { pageSize?: number } = {}) {
  const enabled = useIsCamper();
  const query = useInfiniteQuery({
    queryKey: [...houseMembersQueryKey, pageSize],
    queryFn: ({ pageParam }): Promise<HouseMembersResponse> =>
      houseApi.getHouseMembers({ limit: pageSize, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.pagination.hasMore
        ? (last.pagination.nextOffset ?? undefined)
        : undefined,
    select: (data): HouseMembersData => {
      const last = data.pages[data.pages.length - 1];
      return {
        members: data.pages.flatMap((p) => p.members),
        total: last?.pagination.total ?? 0,
        hasHouse: last?.hasHouse ?? false,
      };
    },
    enabled,
    retry: shouldRetry,
  });
  useRecheckSessionOn401(query.error);
  return query;
}
