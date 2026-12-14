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

/*
 * Admin wire types for /api/admin/messages (IT-138). Mirrors the "Admin API
 * (draft)" section of docs/api/messages.md, still in the BE PRs.
 */

/** Announcements and legacy messages; tree edits keep the 120 limit above. */
export const ANNOUNCEMENT_CONTENT_MAX_LENGTH = 500;

/** Rows per page of the admin list. The API allows 1–100. */
export const ADMIN_MESSAGES_PAGE_SIZE = 20;

/** Target id of a camp-wide broadcast. Other targets are house UUIDs. */
export const ALL_HOUSES_TARGET = "all";

export type AdminMessageKind = "message" | "announcement";

/** One row of the admin list: a tree decoration or an announcement. */
export type AdminMessage = {
  id: string;
  /** "message" for a camper's decoration, "announcement" for Admin posts. */
  kind: AdminMessageKind;
  content: string;
  /** ISO 8601. */
  createdAt: string;
  editedAt: string | null;
  /** Set when soft-deleted. Only listed with `includeDeleted`. */
  deletedAt: string | null;
  /**
   * A house UUID, "all" for a broadcast, or null for a decoration on the
   * shared tree, which belongs to no house.
   */
  target: string | null;
  /** Set on tree decorations. Announcements have none. */
  decoration: Decoration | null;
  author: {
    role: "camper" | "admin";
    /** The name typed with the decoration, or "Larngear Staff". */
    displayName: string;
    avatarKey: string | null;
  };
};

/** Query of GET /api/admin/messages. Leave out a filter to match all. */
export type AdminListMessagesParams = {
  /** A house UUID, or "all" for broadcasts only. */
  target?: string;
  kind?: AdminMessageKind;
  includeDeleted?: boolean;
  /** 1–100, default 20. */
  limit?: number;
  /** `nextCursor` of the previous page, with the same filters. */
  before?: string;
};

/** 200 from GET /api/admin/messages. Newest first. */
export type AdminListMessagesResponse = {
  items: Array<AdminMessage>;
  /** null when there are no more pages. */
  nextCursor: string | null;
};

/** A house, or `{ id: "all", name: "All houses" }`. */
export type MessageTarget = { id: string; name: string };

/** 200 from GET /api/admin/messages/targets: "all" first, then 8 houses. */
export type MessageTargetsResponse = { targets: Array<MessageTarget> };

/** POST /api/admin/messages. Creates an announcement; no decoration. */
export type AdminPostMessageRequest = { target: string; content: string };

/** PATCH /api/admin/messages/:id. Only the content can change. */
export type AdminEditMessageRequest = { content: string };

/** Success body of POST and PATCH. DELETE answers 204 with no body. */
export type AdminMessageResponse = { item: AdminMessage };
