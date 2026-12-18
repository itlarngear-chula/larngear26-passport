import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type {
  AdminListMessagesResponse,
  AdminMessage,
  AdminMessageKind,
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

export type ListData = InfiniteData<AdminListMessagesResponse, string | null>;

type ListUpdate = (
  items: Array<AdminMessage>,
  filters: AdminMessageFilters,
) => Array<AdminMessage>;

/**
 * Shows a saved edit or deletion in every cached list. A load that started
 * before the save may still carry the old rows and would bring them back, so
 * it is cancelled first. The reload afterwards replaces it, and fills the gap
 * a deleted row leaves.
 */
async function applyToLists(queryClient: QueryClient, update: ListUpdate) {
  const queryKey = adminMessagesKeys.lists();
  await queryClient.cancelQueries({ queryKey });
  for (const [key, data] of queryClient.getQueriesData<ListData>({
    queryKey,
  })) {
    if (!data) continue;
    const filters = key[3] as AdminMessageFilters;
    queryClient.setQueryData<ListData>(key, {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: update(page.items, filters),
      })),
    });
  }
  void queryClient.invalidateQueries({ queryKey });
}

/** Puts an edited message in the lists. */
export function showEdited(queryClient: QueryClient, item: AdminMessage) {
  return applyToLists(queryClient, (items) =>
    items.map((m) => (m.id === item.id ? item : m)),
  );
}

/** Takes a deleted message off the lists, or marks it where those show. */
export function showDeleted(queryClient: QueryClient, id: string) {
  const deletedAt = new Date().toISOString();
  return applyToLists(queryClient, (items, filters) =>
    filters.includeDeleted
      ? items.map((m) => (m.id === id ? { ...m, deletedAt } : m))
      : items.filter((m) => m.id !== id),
  );
}
