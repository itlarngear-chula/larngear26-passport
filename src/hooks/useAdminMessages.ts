"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { adminMessagesApi } from "@/lib/api/admin-messages";
import { ApiError, shouldRetry } from "@/lib/api/request";
import {
  ADMIN_MESSAGES_PAGE_SIZE,
  type AdminListMessagesResponse,
  type AdminMessage,
  type AdminMessageKind,
  type AdminPostMessageRequest,
  type MessageTarget,
} from "@/types/message";

/** What the admin list shows. null means "no filter". */
export type AdminMessageFilters = {
  /** A house UUID, or "all" for broadcasts only. */
  target: string | null;
  kind: AdminMessageKind | null;
  includeDeleted: boolean;
};

export const DEFAULT_ADMIN_MESSAGE_FILTERS: AdminMessageFilters = {
  target: null,
  kind: null,
  includeDeleted: false,
};

/** Under ["messages"], so logout clears them with the rest. */
export const adminMessagesKeys = {
  all: ["messages", "admin"] as const,
  lists: () => [...adminMessagesKeys.all, "list"] as const,
  list: (filters: AdminMessageFilters) =>
    [...adminMessagesKeys.lists(), filters] as const,
  targets: () => [...adminMessagesKeys.all, "targets"] as const,
};

type ListData = InfiniteData<AdminListMessagesResponse, string | null>;

function useIsAdmin() {
  return useAuth().user?.role === "admin";
}

/** "All houses" and the 8 houses. Loads only for a signed-in admin. */
export function useMessageTargets() {
  const isAdmin = useIsAdmin();
  return useQuery<Array<MessageTarget>, ApiError>({
    queryKey: adminMessagesKeys.targets(),
    queryFn: async () => (await adminMessagesApi.getMessageTargets()).targets,
    enabled: isAdmin,
    // Houses do not change during camp.
    staleTime: Infinity,
    retry: shouldRetry,
  });
}

/**
 * The admin list, newest first, a page at a time: call `fetchNextPage()`
 * while `hasNextPage`. Loads only for a signed-in admin.
 */
export function useAdminMessages(filters: AdminMessageFilters) {
  const isAdmin = useIsAdmin();
  return useInfiniteQuery<
    AdminListMessagesResponse,
    ApiError,
    ListData,
    ReturnType<typeof adminMessagesKeys.list>,
    string | null
  >({
    queryKey: adminMessagesKeys.list(filters),
    queryFn: ({ pageParam }) =>
      adminMessagesApi.adminListMessages({
        target: filters.target ?? undefined,
        kind: filters.kind ?? undefined,
        includeDeleted: filters.includeDeleted,
        limit: ADMIN_MESSAGES_PAGE_SIZE,
        before: pageParam ?? undefined,
      }),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: isAdmin,
    retry: shouldRetry,
  });
}

/** Changes every cached list page in place, keeping the scroll position. */
function updateLists(
  queryClient: QueryClient,
  update: (
    items: Array<AdminMessage>,
    filters: AdminMessageFilters,
  ) => Array<AdminMessage>,
) {
  for (const [queryKey, data] of queryClient.getQueriesData<ListData>({
    queryKey: adminMessagesKeys.lists(),
  })) {
    if (!data) continue;
    const filters = queryKey[3] as AdminMessageFilters;
    queryClient.setQueryData<ListData>(queryKey, {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: update(page.items, filters),
      })),
    });
  }
}

/** Someone else deleted it first: reload so it shows as it really is. */
function reloadIfGone(queryClient: QueryClient, error: unknown) {
  if (error instanceof ApiError && error.code === "NOT_FOUND")
    void queryClient.invalidateQueries({ queryKey: adminMessagesKeys.lists() });
}

/**
 * Posts an announcement to a house, or to all of them with "all". On failure
 * the form keeps its text: show the error with toAdminFormError().
 */
export function useAdminPostMessage() {
  const queryClient = useQueryClient();
  return useMutation<AdminMessage, ApiError, AdminPostMessageRequest>({
    mutationFn: async (body) =>
      (
        await adminMessagesApi.adminPostMessage({
          ...body,
          content: body.content.trim(),
        })
      ).item,
    // Fail at once when offline, instead of waiting with the form locked.
    networkMode: "always",
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminMessagesKeys.lists() }),
  });
}

/** Changes the content of a decoration or an announcement. */
export function useAdminEditMessage() {
  const queryClient = useQueryClient();
  return useMutation<AdminMessage, ApiError, { id: string; content: string }>({
    mutationFn: async ({ id, content }) =>
      (await adminMessagesApi.adminEditMessage(id, { content: content.trim() }))
        .item,
    networkMode: "always",
    onSuccess: (item) =>
      updateLists(queryClient, (items) =>
        items.map((m) => (m.id === item.id ? item : m)),
      ),
    onError: (error) => reloadIfGone(queryClient, error),
  });
}

/**
 * Soft-deletes a message. Campers stop seeing it on their next tree refresh.
 * Lists that show deleted rows keep it, marked as deleted.
 */
export function useAdminDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: (id) => adminMessagesApi.adminDeleteMessage(id),
    networkMode: "always",
    onSuccess: (_data, id) => {
      const deletedAt = new Date().toISOString();
      updateLists(queryClient, (items, filters) =>
        filters.includeDeleted
          ? items.map((m) => (m.id === id ? { ...m, deletedAt } : m))
          : items.filter((m) => m.id !== id),
      );
    },
    onError: (error) => reloadIfGone(queryClient, error),
  });
}
