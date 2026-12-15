import { ApiError } from "@/lib/api/request";
import { isMockAuth } from "@/lib/auth/mock";
import {
  ADMIN_MESSAGES_PAGE_SIZE,
  ALL_HOUSES_TARGET,
  ANNOUNCEMENT_CONTENT_MAX_LENGTH,
  MESSAGE_CONTENT_MAX_LENGTH,
  type AdminEditMessageRequest,
  type AdminListMessagesParams,
  type AdminListMessagesResponse,
  type AdminMessage,
  type AdminMessageResponse,
  type AdminPostMessageRequest,
  type MessageTarget,
  type MessageTargetsResponse,
  type TreeMessage,
} from "@/types/message";
import { getFixture } from "./fixtures";
import { mockModeration } from "./moderation";

export const ADMIN_MOCK_SCENARIOS = [
  /** Tree decorations, house announcements, broadcasts and deleted rows. */
  "normal",
  /** Nothing posted yet. */
  "empty",
  /** Reads work; every edit, delete and post fails with a 500. */
  "write-error",
  /** Every call fails with a 500. */
  "error",
  /** Every call fails with 403, as for a camper session. */
  "forbidden",
] as const;

export type AdminMockScenario = (typeof ADMIN_MOCK_SCENARIOS)[number];

export function isAdminMockScenario(
  value: unknown,
): value is AdminMockScenario {
  return (ADMIN_MOCK_SCENARIOS as ReadonlyArray<unknown>).includes(value);
}

/** The 8 houses. House 1 has the mock camper's houseId. */
export const MOCK_HOUSES: Array<MessageTarget> = Array.from(
  { length: 8 },
  (_, i) => ({
    id: `00000000-0000-4000-8000-0000000000a${i + 1}`,
    name: `House ${i + 1}`,
  }),
);

const STAFF = {
  role: "admin",
  displayName: "Larngear Staff",
  avatarKey: null,
} as const;

/** Newest first, a few minutes apart, ending at `now`. */
function minutesAgo(now: number, minutes: number) {
  return new Date(now - minutes * 60_000).toISOString();
}

function fromTree(message: TreeMessage, createdAt: string): AdminMessage {
  return {
    id: message.id,
    kind: "message",
    content: message.content,
    createdAt,
    editedAt: null,
    deletedAt: null,
    target: null,
    decoration: message.decoration,
    author: { role: "camper", displayName: message.name, avatarKey: null },
  };
}

function announcement(
  id: string,
  target: string,
  content: string,
  createdAt: string,
): AdminMessage {
  return {
    id,
    kind: "announcement",
    content,
    createdAt,
    editedAt: null,
    deletedAt: null,
    target,
    decoration: null,
    author: STAFF,
  };
}

/**
 * Same ids as the camper tree fixtures, so a deletion here also hides the
 * decoration on the camper's tree (see moderation.ts).
 */
export function makeAdminFixture(now = Date.now()): Array<AdminMessage> {
  const { ownMessage, others } = getFixture("full");
  const tree = [ownMessage!, ...others].map((m, i) =>
    fromTree(m, minutesAgo(now, 10 + i * 7)),
  );
  const houseAnnouncements = MOCK_HOUSES.map(({ id, name }, i) =>
    announcement(
      `mock-ann-${i + 1}`,
      id,
      `${name} รวมตัวที่ลานกิจกรรมเวลา 13:00 น.`,
      minutesAgo(now, 15 + i * 23),
    ),
  );
  const broadcasts = [
    "ยินดีต้อนรับสู่ค่าย Larngear 26!",
    "อย่าลืมตกแต่งต้นคริสต์มาสวันละ 1 ชิ้นนะ",
  ].map((content, i) =>
    announcement(
      `mock-broadcast-${i + 1}`,
      ALL_HOUSES_TARGET,
      content,
      minutesAgo(now, 5 + i * 120),
    ),
  );

  // A camper's house message from before the shared tree: no decoration.
  const legacy: AdminMessage = {
    ...announcement(
      "mock-legacy-1",
      MOCK_HOUSES[0].id,
      "สวัสดีชาวบ้าน 1 ทุกคน",
      minutesAgo(now, 8),
    ),
    kind: "message",
    author: { role: "camper", displayName: "Mocky", avatarKey: null },
  };

  const items = [...tree, ...houseAnnouncements, ...broadcasts, legacy];
  // A few already moderated, for the "show deleted" filter.
  for (const id of ["mock-29", "mock-30", "mock-ann-8"]) {
    const item = items.find((m) => m.id === id)!;
    item.deletedAt = minutesAgo(now, 1);
  }
  const edited = items.find((m) => m.id === "mock-ann-1")!;
  edited.editedAt = minutesAgo(now, 2);

  return items.sort(byNewest);
}

function byNewest(a: AdminMessage, b: AdminMessage) {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

function matches(item: AdminMessage, params: AdminListMessagesParams) {
  if (!params.includeDeleted && item.deletedAt) return false;
  if (params.kind && item.kind !== params.kind) return false;
  if (params.target === ALL_HOUSES_TARGET)
    return item.kind === "announcement" && item.target === ALL_HOUSES_TARGET;
  if (params.target) return item.target === params.target;
  return true;
}

function invalidContent(content: string, max: number) {
  const trimmed = content.trim();
  if (!trimmed) return { trimmed, error: "Message is required." };
  if (trimmed.length > max)
    return { trimmed, error: `Message must be at most ${max} characters.` };
  return { trimmed, error: null };
}

/**
 * In-browser stand-in for /api/admin/messages. Changes are kept in memory
 * until the page reloads.
 */
export function createAdminMessagesMock(
  scenario: AdminMockScenario,
  latencyMs = 300,
) {
  const items = scenario === "empty" ? [] : makeAdminFixture();
  let nextId = 1;

  async function start(isWrite = false) {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    if (scenario === "forbidden") throw new ApiError("FORBIDDEN", 403);
    if (scenario === "error" || (isWrite && scenario === "write-error"))
      throw new ApiError("INTERNAL_ERROR", 500);
  }

  function findActive(id: string) {
    const item = items.find((m) => m.id === id && !m.deletedAt);
    if (!item) throw new ApiError("NOT_FOUND", 404);
    return item;
  }

  return {
    async adminListMessages(
      params: AdminListMessagesParams = {},
    ): Promise<AdminListMessagesResponse> {
      await start();
      const limit = params.limit ?? ADMIN_MESSAGES_PAGE_SIZE;
      const filtered = items.filter((m) => matches(m, params));
      // The cursor is the id of the last row of the previous page.
      const from = params.before
        ? filtered.findIndex((m) => m.id === params.before) + 1
        : 0;
      const page = filtered.slice(from, from + limit);
      const hasMore = from + limit < filtered.length;
      return {
        items: page.map((m) => ({ ...m })),
        nextCursor: hasMore ? page.at(-1)!.id : null,
      };
    },

    async getMessageTargets(): Promise<MessageTargetsResponse> {
      await start();
      return {
        targets: [
          { id: ALL_HOUSES_TARGET, name: "All houses" },
          ...MOCK_HOUSES,
        ],
      };
    },

    async adminPostMessage(
      body: AdminPostMessageRequest,
    ): Promise<AdminMessageResponse> {
      await start(true);
      const isKnownTarget =
        body.target === ALL_HOUSES_TARGET ||
        MOCK_HOUSES.some((h) => h.id === body.target);
      if (!isKnownTarget) throw new ApiError("NOT_FOUND", 404);
      const { trimmed, error } = invalidContent(
        body.content,
        ANNOUNCEMENT_CONTENT_MAX_LENGTH,
      );
      if (error)
        throw new ApiError("VALIDATION_ERROR", 400, {
          details: { content: error },
        });

      const item = announcement(
        `mock-new-${nextId++}`,
        body.target,
        trimmed,
        new Date().toISOString(),
      );
      items.unshift(item);
      return { item: { ...item } };
    },

    async adminEditMessage(
      id: string,
      body: AdminEditMessageRequest,
    ): Promise<AdminMessageResponse> {
      await start(true);
      const item = findActive(id);
      const max = item.decoration
        ? MESSAGE_CONTENT_MAX_LENGTH
        : ANNOUNCEMENT_CONTENT_MAX_LENGTH;
      const { trimmed, error } = invalidContent(body.content, max);
      if (error)
        throw new ApiError("VALIDATION_ERROR", 400, {
          details: { content: error },
        });

      item.content = trimmed;
      item.editedAt = new Date().toISOString();
      mockModeration.editedContents.set(id, trimmed);
      return { item: { ...item } };
    },

    async adminDeleteMessage(id: string): Promise<void> {
      await start(true);
      const item = findActive(id);
      item.deletedAt = new Date().toISOString();
      mockModeration.deletedIds.add(id);
    },
  };
}

/**
 * Set NEXT_PUBLIC_ADMIN_MESSAGES_MOCK to one of ADMIN_MOCK_SCENARIOS. When
 * unset, it follows NEXT_PUBLIC_AUTH_MOCK: auth mock on means "normal".
 * Never on in production builds.
 */
const MOCK_FLAG = process.env.NEXT_PUBLIC_ADMIN_MESSAGES_MOCK;

function getActiveScenario(): AdminMockScenario | null {
  if (process.env.NODE_ENV === "production") return null;
  if (isAdminMockScenario(MOCK_FLAG)) return MOCK_FLAG;
  return isMockAuth ? "normal" : null;
}

const activeScenario = getActiveScenario();

export const adminMessagesMock =
  activeScenario === null ? null : createAdminMessagesMock(activeScenario);
