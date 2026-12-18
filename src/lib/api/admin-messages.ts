import { adminMessagesMock } from "@/mocks/messages/admin-mock";
import type {
  AdminEditMessageRequest,
  AdminListMessagesParams,
  AdminListMessagesResponse,
  AdminMessageResponse,
  AdminPostMessageRequest,
  MessageTargetsResponse,
} from "@/types/message";
import { apiRequest } from "./request";

const ADMIN_MESSAGES_PATH = "/api/admin/messages";

function toQuery(params: AdminListMessagesParams): string {
  const query = new URLSearchParams();
  if (params.target) query.set("target", params.target);
  if (params.kind) query.set("kind", params.kind);
  if (params.includeDeleted) query.set("includeDeleted", "true");
  if (params.limit !== undefined) query.set("limit", String(params.limit));
  if (params.before) query.set("before", params.before);
  const text = query.toString();
  return text ? `?${text}` : "";
}

function messagePath(id: string) {
  return `${ADMIN_MESSAGES_PATH}/${encodeURIComponent(id)}`;
}

const realAdminMessagesApi = {
  /** Newest first. Pass `nextCursor` back as `before` for the next page. */
  adminListMessages(
    params: AdminListMessagesParams = {},
  ): Promise<AdminListMessagesResponse> {
    return apiRequest(`${ADMIN_MESSAGES_PATH}${toQuery(params)}`);
  },

  /** "All houses" plus the 8 houses, for the filter and the composer. */
  getMessageTargets(): Promise<MessageTargetsResponse> {
    return apiRequest(`${ADMIN_MESSAGES_PATH}/targets`);
  },

  /** Posts an announcement to one house, or to every house with "all". */
  adminPostMessage(
    body: AdminPostMessageRequest,
  ): Promise<AdminMessageResponse> {
    return apiRequest(ADMIN_MESSAGES_PATH, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /** Changes the content. NOT_FOUND when it was deleted meanwhile. */
  adminEditMessage(
    id: string,
    body: AdminEditMessageRequest,
  ): Promise<AdminMessageResponse> {
    return apiRequest(messagePath(id), {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },

  /** Soft delete: campers stop seeing it; admins still can, if they ask. */
  async adminDeleteMessage(id: string): Promise<void> {
    await apiRequest<void>(messagePath(id), { method: "DELETE" });
  },
};

/** Typed client for /api/admin/messages. Switches to the mock when set. */
export const adminMessagesApi: typeof realAdminMessagesApi =
  adminMessagesMock ?? realAdminMessagesApi;
