import { messagesMock } from "@/mocks/messages/mock";
import {
  TREE_MAX_MESSAGES,
  type PostMessageRequest,
  type PostMessageResponse,
  type TreeMessage,
  type TreeResponse,
} from "@/types/message";
import { ApiError, apiRequest } from "./request";

const MESSAGES_PATH = "/api/messages";

/** When the server never answers, fail so the camper can try again. */
export const LOAD_TIMEOUT_MS = 10_000;
const POST_TIMEOUT_MS = 15_000;

const realMessagesApi = {
  /** Today's tree. Every call picks other campers' messages again. */
  getTree(): Promise<TreeResponse> {
    return apiRequest<TreeResponse>(MESSAGES_PATH, {
      signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
    });
  },

  /**
   * Adds the camper's decoration for today. Throws VALIDATION_ERROR with
   * `details`, or RATE_LIMITED when they already posted today.
   */
  postMessage(body: PostMessageRequest): Promise<PostMessageResponse> {
    return apiRequest<PostMessageResponse>(MESSAGES_PATH, {
      method: "POST",
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    });
  },
};

/** Typed client for /api/messages. Switches to the mock when the flag is set. */
export const messagesApi: typeof realMessagesApi =
  messagesMock ?? realMessagesApi;

export type TreeData = {
  /** The camper's own message always comes first, so it never changes place. */
  messages: Array<TreeMessage>;
  ownMessage: TreeMessage | null;
  /** Also true when an Admin has hidden the camper's message. */
  hasPostedToday: boolean;
};

export function toTreeData({
  messages,
  hasPostedToday,
}: TreeResponse): TreeData {
  const ownMessage = messages.find((m) => m.isOwn) ?? null;
  const others = messages.filter((m) => !m.isOwn);
  return {
    messages: ownMessage ? [ownMessage, ...others] : others,
    ownMessage,
    hasPostedToday: hasPostedToday || ownMessage !== null,
  };
}

/** Puts the camper's message on the tree. A full tree drops one other message. */
export function withOwnMessage(
  tree: TreeResponse,
  ownMessage: TreeMessage,
): TreeResponse {
  const others = tree.messages.filter((m) => !m.isOwn);
  return {
    messages: [ownMessage, ...others.slice(0, TREE_MAX_MESSAGES - 1)],
    hasPostedToday: true,
  };
}

export function trimMessage(body: PostMessageRequest): PostMessageRequest {
  return { ...body, name: body.name.trim(), content: body.content.trim() };
}

/**
 * A failed post, split for the form: `fieldErrors` go next to their input,
 * `formError` is for everything else.
 */
export type MessageFormErrors = {
  fieldErrors: Partial<Record<keyof PostMessageRequest, string>>;
  formError: string | null;
};

const ALREADY_POSTED_MESSAGE =
  "วันนี้คุณตกแต่งต้นคริสต์มาสไปแล้ว\nพรุ่งนี้มาตกแต่งใหม่ได้นะ";
const POST_FAILED_MESSAGE = "ตกแต่งไม่สำเร็จ กรุณาลองอีกครั้ง";

export function toMessageFormErrors(error: unknown): MessageFormErrors {
  if (error === null || error === undefined)
    return { fieldErrors: {}, formError: null };

  if (error instanceof ApiError && error.code === "RATE_LIMITED")
    return { fieldErrors: {}, formError: ALREADY_POSTED_MESSAGE };

  if (error instanceof ApiError && error.code === "VALIDATION_ERROR") {
    const { decoration, name, content } = error.details ?? {};
    const fieldErrors = {
      ...(decoration && { decoration }),
      ...(name && { name }),
      ...(content && { content }),
    };
    if (Object.keys(fieldErrors).length > 0)
      return { fieldErrors, formError: null };
  }

  return { fieldErrors: {}, formError: POST_FAILED_MESSAGE };
}
