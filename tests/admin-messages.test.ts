import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import {
  contentLimit,
  formatMessageTime,
  isAccessError,
  kindLabel,
  targetLabel,
  toAdminErrorMessage,
  toPostErrorMessage,
  validateAdminContent,
} from "@/components/messages/admin/admin-message-format";
import { adminMessagesApi } from "@/lib/api/admin-messages";
import { ApiError } from "@/lib/api/request";
import {
  MOCK_HOUSES,
  createAdminMessagesMock,
} from "@/mocks/messages/admin-mock";
import { createMessagesMock } from "@/mocks/messages/mock";
import { mockModeration } from "@/mocks/messages/moderation";
import {
  ALL_HOUSES_TARGET,
  ANNOUNCEMENT_CONTENT_MAX_LENGTH,
  MESSAGE_CONTENT_MAX_LENGTH,
} from "@/types/message";

const TARGETS = [{ id: ALL_HOUSES_TARGET, name: "All houses" }, ...MOCK_HOUSES];
const HOUSE_1 = MOCK_HOUSES[0].id;

const adminMock = (scenario: Parameters<typeof createAdminMessagesMock>[0]) =>
  createAdminMessagesMock(scenario, 0);

function mockFetch(status: number, body?: unknown) {
  return mock.method(globalThis, "fetch", async () =>
    body === undefined
      ? new Response(null, { status })
      : Response.json(body, { status }),
  );
}

afterEach(() => {
  mock.restoreAll();
  mockModeration.deletedIds.clear();
  mockModeration.editedContents.clear();
});

// --- client ---------------------------------------------------------------

test("adminListMessages sends only the filters that are set", async () => {
  const fetchMock = mockFetch(200, { items: [], nextCursor: null });
  await adminMessagesApi.adminListMessages();
  await adminMessagesApi.adminListMessages({
    target: HOUSE_1,
    kind: "announcement",
    includeDeleted: true,
    limit: 20,
    before: "abc",
  });
  const urls = fetchMock.mock.calls.map((call) => String(call.arguments[0]));
  assert.equal(urls[0], "/api/admin/messages");
  assert.equal(
    urls[1],
    `/api/admin/messages?target=${HOUSE_1}&kind=announcement&includeDeleted=true&limit=20&before=abc`,
  );
});

test("adminEditMessage and adminDeleteMessage use PATCH and DELETE on the id", async () => {
  const fetchMock = mockFetch(200, { item: {} });
  await adminMessagesApi.adminEditMessage("id 1", { content: "x" });
  const [url, init] = fetchMock.mock.calls[0].arguments as [
    string,
    RequestInit,
  ];
  assert.equal(url, "/api/admin/messages/id%201");
  assert.equal(init.method, "PATCH");
  assert.equal(init.body, JSON.stringify({ content: "x" }));
});

test("adminDeleteMessage resolves on 204 with no body", async () => {
  const fetchMock = mockFetch(204);
  assert.equal(await adminMessagesApi.adminDeleteMessage("id-1"), undefined);
  const init = fetchMock.mock.calls[0].arguments[1] as RequestInit;
  assert.equal(init.method, "DELETE");
});

test("a 404 becomes NOT_FOUND", async () => {
  mockFetch(404, { error: { code: "NOT_FOUND" } });
  await assert.rejects(
    adminMessagesApi.adminDeleteMessage("gone"),
    (error) => error instanceof ApiError && error.code === "NOT_FOUND",
  );
});

// --- mock -----------------------------------------------------------------

test("the admin mock filters by house, broadcast, kind and deleted", async () => {
  const api = adminMock("normal");
  const all = (await api.adminListMessages({ limit: 100 })).items;
  assert.ok(all.every((m) => m.deletedAt === null));
  assert.ok(all.some((m) => m.kind === "message" && m.target === null));

  const house = (await api.adminListMessages({ target: HOUSE_1, limit: 100 }))
    .items;
  assert.ok(house.length > 0);
  assert.ok(house.every((m) => m.target === HOUSE_1));

  const broadcasts = (
    await api.adminListMessages({ target: ALL_HOUSES_TARGET, limit: 100 })
  ).items;
  assert.ok(broadcasts.length > 0);
  assert.ok(broadcasts.every((m) => m.target === ALL_HOUSES_TARGET));

  const camper = (await api.adminListMessages({ kind: "message", limit: 100 }))
    .items;
  assert.ok(camper.every((m) => m.author.role === "camper"));
  // Shared-tree entries have a decoration; old house messages have a house.
  assert.ok(
    camper.every((m) => (m.decoration === null) === (m.target !== null)),
  );

  const withDeleted = (
    await api.adminListMessages({ includeDeleted: true, limit: 100 })
  ).items;
  assert.ok(withDeleted.some((m) => m.deletedAt !== null));
});

test("the admin mock pages newest first until nextCursor is null", async () => {
  const api = adminMock("normal");
  const ids: Array<string> = [];
  const dates: Array<string> = [];
  let before: string | undefined;
  do {
    const page = await api.adminListMessages({ limit: 7, before });
    ids.push(...page.items.map((m) => m.id));
    dates.push(...page.items.map((m) => m.createdAt));
    before = page.nextCursor ?? undefined;
  } while (before);
  const everything = await api.adminListMessages({ limit: 100 });
  assert.deepEqual(
    ids,
    everything.items.map((m) => m.id),
  );
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test("editing keeps the decoration limit, announcements allow more", async () => {
  const api = adminMock("normal");
  const long = "ก".repeat(MESSAGE_CONTENT_MAX_LENGTH + 1);
  await assert.rejects(
    api.adminEditMessage("mock-own", { content: long }),
    (error) => error instanceof ApiError && error.code === "VALIDATION_ERROR",
  );
  const { item } = await api.adminEditMessage("mock-ann-1", {
    content: `  ${long}  `,
  });
  assert.equal(item.content, long);
  assert.ok(item.editedAt);
});

test("a deleted decoration leaves the camper's tree", async () => {
  const camper = createMessagesMock("only-me", 0);
  assert.equal((await camper.getTree()).messages.length, 1);

  const admin = adminMock("normal");
  await admin.adminDeleteMessage("mock-own");
  assert.deepEqual((await camper.getTree()).messages, []);
  // Still counts as today's post.
  await assert.rejects(
    camper.postMessage({ decoration: "bell", name: "a", content: "b" }),
    (error) => error instanceof ApiError && error.code === "RATE_LIMITED",
  );
  // A second delete finds nothing.
  await assert.rejects(
    admin.adminDeleteMessage("mock-own"),
    (error) => error instanceof ApiError && error.code === "NOT_FOUND",
  );
});

test("an edited decoration shows the new text on the camper's tree", async () => {
  const camper = createMessagesMock("only-me", 0);
  await adminMock("normal").adminEditMessage("mock-own", { content: "edited" });
  assert.equal((await camper.getTree()).messages[0].content, "edited");
});

test("posting an announcement puts it first, and checks the target", async () => {
  const api = adminMock("empty");
  const { item } = await api.adminPostMessage({
    target: ALL_HOUSES_TARGET,
    content: " hello ",
  });
  assert.equal(item.content, "hello");
  assert.equal(item.decoration, null);
  assert.equal((await api.adminListMessages()).items[0].id, item.id);
  await assert.rejects(
    api.adminPostMessage({ target: "unknown", content: "x" }),
    (error) => error instanceof ApiError && error.code === "NOT_FOUND",
  );
});

test("write-error fails writes but not reads; forbidden fails everything", async () => {
  const writeError = adminMock("write-error");
  assert.ok((await writeError.adminListMessages()).items.length > 0);
  await assert.rejects(
    writeError.adminDeleteMessage("mock-1"),
    (error) => error instanceof ApiError && error.code === "INTERNAL_ERROR",
  );
  await assert.rejects(adminMock("forbidden").getMessageTargets(), (error) =>
    isAccessError(error),
  );
});

// --- format helpers --------------------------------------------------------

test("targetLabel names the shared tree, all houses and each house", () => {
  assert.equal(targetLabel({ target: null }, TARGETS), "ต้นคริสต์มาสรวม");
  assert.equal(targetLabel({ target: ALL_HOUSES_TARGET }, TARGETS), "ทุกบ้าน");
  assert.equal(targetLabel({ target: HOUSE_1 }, TARGETS), "House 1");
  assert.equal(targetLabel({ target: HOUSE_1 }, undefined), "บ้านอื่น");
});

test("contentLimit and validateAdminContent follow the server rules", () => {
  assert.equal(
    contentLimit({ decoration: "sock" }),
    MESSAGE_CONTENT_MAX_LENGTH,
  );
  assert.equal(
    contentLimit({ decoration: null }),
    ANNOUNCEMENT_CONTENT_MAX_LENGTH,
  );
  assert.ok(validateAdminContent("   ", 10));
  assert.ok(validateAdminContent("a".repeat(11), 10));
  assert.equal(validateAdminContent(` ${"a".repeat(10)} `, 10), null);
});

test("kindLabel tells an old house message from an announcement", () => {
  assert.equal(kindLabel({ kind: "announcement", decoration: null }), "ประกาศ");
  assert.equal(kindLabel({ kind: "message", decoration: null }), "ข้อความ");
  assert.equal(kindLabel({ kind: "message", decoration: "bell" }), "ของตกแต่ง");
});

test("admin text the API cannot store is rejected, whole emoji are not", () => {
  assert.equal(validateAdminContent("hi 🎄", 10), null);
  assert.ok(validateAdminContent("hi \ud83c", 10));
  assert.ok(validateAdminContent("hi\0there", 10));
});

test("a 404 names the house when posting, the message otherwise", () => {
  const error = new ApiError("NOT_FOUND", 404);
  assert.match(toPostErrorMessage(error), /ไม่พบบ้าน/);
  assert.match(toAdminErrorMessage(error), /ไม่พบข้อความ/);
  assert.match(
    toPostErrorMessage(new ApiError("FORBIDDEN", 403)),
    /ไม่มีสิทธิ์/,
  );
});

test("toAdminErrorMessage explains each error", () => {
  assert.match(toAdminErrorMessage(new ApiError("NOT_FOUND", 404)), /ไม่พบ/);
  assert.match(
    toAdminErrorMessage(new ApiError("FORBIDDEN", 403)),
    /ไม่มีสิทธิ์/,
  );
  assert.match(toAdminErrorMessage(new Error("x")), /ลองอีกครั้ง/);
});

test("formatMessageTime uses Thai time and survives bad input", () => {
  assert.match(formatMessageTime("2026-12-14T06:05:00Z"), /13:05/);
  assert.equal(formatMessageTime("nope"), "-");
});
