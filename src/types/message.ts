/**
 * Wire types for /api/messages, the Christmas tree board shared by the camp.
 *
 * Mirrors docs/api/messages.md (IT-137), which is still in PR #27. If the
 * contract changes, update this file; the client, mock and hooks follow from it.
 */

/** Length limits use string.length on trimmed text, like the Figma counters. */
export const MESSAGE_NAME_MAX_LENGTH = 10;
export const MESSAGE_CONTENT_MAX_LENGTH = 120;

/** Most decorations shown on the tree at once, the camper's own included. */
export const TREE_MAX_MESSAGES = 12;

export const DECORATIONS = [
  "sock",
  "candy",
  "letter",
  "bell",
  "snowman",
  "cookie",
] as const;

export type Decoration = (typeof DECORATIONS)[number];

/** One decoration on the tree, with the message behind it. */
export type TreeMessage = {
  id: string;
  decoration: Decoration;
  /** Typed by the camper for this message. Not the profile name. */
  name: string;
  content: string;
  /** True for the signed-in camper's own message (the "ME" tag). */
  isOwn: boolean;
};

/**
 * 200 from GET /api/messages. Only today's messages (Thai time): the camper's
 * own one, if posted, plus a random pick of other campers'.
 */
export type TreeResponse = {
  messages: Array<TreeMessage>;
  /**
   * Whether the camper has used today's post. Can be true with no own message:
   * one that an Admin has hidden still counts.
   */
  hasPostedToday: boolean;
};

/** POST /api/messages. Both texts are required. One post per camper per day. */
export type PostMessageRequest = {
  decoration: Decoration;
  name: string;
  content: string;
};

/** Success body of POST /api/messages. */
export type PostMessageResponse = { message: TreeMessage };
