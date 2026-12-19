import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { announcementsApi } from "@/lib/api/announcements";
import {
  messagesApi,
  toMessageFormErrors,
  toTreeData,
  trimMessage,
  withOwnMessage,
} from "@/lib/api/messages";
import { ApiError, shouldRetry } from "@/lib/api/request";
import { createMessagesMock } from "@/mocks/messages/mock";
import {
  DECORATIONS,
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_NAME_MAX_LENGTH,
  TREE_MAX_MESSAGES,
  type PostMessageRequest,
  type TreeMessage,
} from "@/types/message";

const BODY: PostMessageRequest = {
  decoration: "bell",
  name: "nongae",
  content: "hello",
};

function message(id: string, isOwn = false): TreeMessage {
  return { id, decoration: "candy", name: id, content: id, isOwn };
}

const noLatency = (scenario: Parameters<typeof createMessagesMock>[0]) =>
  createMessagesMock(scenario, 0);

function mockFetch(status: number, body: unknown) {
  return mock.method(globalThis, "fetch", async () =>
    Response.json(body, { status }),
  );
}

afterEach(() => mock.restoreAll());

test("toTreeData puts the own message first", () => {
  const data = toTreeData({
    messages: [message("a"), message("me", true), message("b")],
    hasPostedToday: true,
  });
  assert.deepEqual(
    data.messages.map((m) => m.id),
    ["me", "a", "b"],
  );
  assert.equal(data.ownMessage?.id, "me");
  assert.equal(data.hasPostedToday, true);
});

test("toTreeData trusts the API on whether today's post is used", () => {
  const messages = [message("a")];
  const hidden = toTreeData({ messages, hasPostedToday: true });
  assert.equal(hidden.ownMessage, null);
  assert.equal(hidden.hasPostedToday, true);
  assert.equal(
    toTreeData({ messages, hasPostedToday: false }).hasPostedToday,
    false,
  );
});

test("withOwnMessage keeps a full tree at its limit and replaces an older own message", () => {
  const full = {
    messages: Array.from({ length: TREE_MAX_MESSAGES }, (_, i) =>
      message(`${i}`),
    ),
    hasPostedToday: false,
  };
  const pending = withOwnMessage(full, message("pending", true));
  assert.equal(pending.messages.length, TREE_MAX_MESSAGES);
  assert.equal(pending.messages[0].id, "pending");
  assert.equal(pending.hasPostedToday, true);

  const saved = withOwnMessage(pending, message("saved", true));
  assert.deepEqual(
    saved.messages.map((m) => m.id),
    ["saved", ...pending.messages.slice(1).map((m) => m.id)],
  );
  // The input is the rollback copy, so it must not change.
  assert.equal(full.messages.length, TREE_MAX_MESSAGES);
  assert.equal(full.messages[0].id, "0");
  assert.equal(full.hasPostedToday, false);
});

test("trimMessage trims both texts", () => {
  assert.deepEqual(
    trimMessage({ ...BODY, name: " nongae ", content: "\nhello " }),
    BODY,
  );
});

test("the real client calls /api/messages with the session cookie", async () => {
  const tree = { messages: [], hasPostedToday: false };
  const fetchMock = mockFetch(200, tree);
  assert.deepEqual(await messagesApi.getTree(), tree);
  const [getPath, getInit] = fetchMock.mock.calls[0].arguments;
  assert.equal(getPath, "/api/messages");
  assert.equal(getInit?.credentials, "include");
  assert.deepEqual(getInit?.headers, {});

  await messagesApi.postMessage(BODY);
  const [postPath, postInit] = fetchMock.mock.calls[1].arguments;
  assert.equal(postPath, "/api/messages");
  assert.equal(postInit?.method, "POST");
  assert.deepEqual(JSON.parse(String(postInit?.body)), BODY);
});

test("failed requests become ApiError with a known code", async () => {
  mockFetch(400, {
    error: { code: "VALIDATION_ERROR", details: { name: "Too long.", x: 1 } },
  });
  await assert.rejects(messagesApi.postMessage(BODY), {
    name: "ApiError",
    code: "VALIDATION_ERROR",
    status: 400,
    details: { name: "Too long." },
  });

  mock.restoreAll();
  mockFetch(418, { error: { code: "SOMETHING_NEW" } });
  await assert.rejects(messagesApi.getTree(), { code: "UNKNOWN_ERROR" });

  mock.restoreAll();
  mock.method(globalThis, "fetch", async () => {
    throw new TypeError("offline");
  });
  await assert.rejects(messagesApi.getTree(), {
    code: "NETWORK_ERROR",
    status: null,
  });
});

test("a server that never answers becomes a network error", async () => {
  // The time limit passes at once, and fetch only ends when it is aborted.
  mock.method(AbortSignal, "timeout", () => AbortSignal.abort());
  mock.method(globalThis, "fetch", (_url: string, init?: RequestInit) =>
    init?.signal?.aborted
      ? Promise.reject(init.signal.reason)
      : new Promise(() => {}),
  );
  const networkError = { code: "NETWORK_ERROR", status: null };
  await assert.rejects(messagesApi.getTree(), networkError);
  await assert.rejects(messagesApi.postMessage(BODY), networkError);
  await assert.rejects(announcementsApi.getAnnouncements(), networkError);
});

test("only server and network errors are retried, twice at most", () => {
  assert.equal(shouldRetry(0, new ApiError("RATE_LIMITED", 429)), false);
  assert.equal(shouldRetry(0, new ApiError("INTERNAL_ERROR", 500)), true);
  assert.equal(shouldRetry(1, new ApiError("NETWORK_ERROR", null)), true);
  assert.equal(shouldRetry(2, new ApiError("NETWORK_ERROR", null)), false);
});

test("toMessageFormErrors splits errors between the fields and the form", () => {
  assert.deepEqual(toMessageFormErrors(null), {
    fieldErrors: {},
    formError: null,
  });

  const details = { name: "Name is required." };
  assert.deepEqual(
    toMessageFormErrors(new ApiError("VALIDATION_ERROR", 400, { details })),
    { fieldErrors: details, formError: null },
  );

  // No field we know: the form still has to say something.
  const unknownField = toMessageFormErrors(
    new ApiError("VALIDATION_ERROR", 400, { details: { _body: "Bad JSON." } }),
  );
  assert.deepEqual(unknownField, {
    fieldErrors: {},
    formError: "ตกแต่งไม่สำเร็จ กรุณาลองอีกครั้ง",
  });

  assert.match(
    toMessageFormErrors(new ApiError("RATE_LIMITED", 429)).formError ?? "",
    /ตกแต่งต้นคริสต์มาสไปแล้ว/,
  );
  assert.equal(
    toMessageFormErrors(new ApiError("NETWORK_ERROR", null)).formError,
    "ตกแต่งไม่สำเร็จ กรุณาลองอีกครั้ง",
  );
});

test("mock: a refresh changes other messages but always keeps the own one", async () => {
  const api = noLatency("full");
  const seen = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const { messages } = await api.getTree();
    const ids = messages.map((m) => m.id);
    assert.equal(messages.length, TREE_MAX_MESSAGES);
    assert.equal(new Set(ids).size, TREE_MAX_MESSAGES);
    assert.equal(messages.filter((m) => m.isOwn).length, 1);
    seen.add(ids.join());
  }
  assert.ok(seen.size > 1);
});

test("mock: each scenario returns the tree it is named after", async () => {
  const load = async (scenario: Parameters<typeof noLatency>[0]) =>
    toTreeData(await noLatency(scenario).getTree());

  assert.equal((await load("empty")).messages.length, 0);
  assert.equal((await load("only-me")).messages.length, 1);
  assert.equal((await load("only-me")).hasPostedToday, true);

  const notPosted = await load("not-posted");
  assert.equal(notPosted.messages.length, TREE_MAX_MESSAGES);
  assert.equal(notPosted.hasPostedToday, false);

  const hiddenPost = await load("hidden-post");
  assert.equal(hiddenPost.ownMessage, null);
  assert.equal(hiddenPost.hasPostedToday, true);

  for (const m of (await load("max-length")).messages) {
    assert.equal(m.name.length, MESSAGE_NAME_MAX_LENGTH);
    assert.equal(m.content.length, MESSAGE_CONTENT_MAX_LENGTH);
  }
  await assert.rejects(load("error"), { code: "INTERNAL_ERROR" });
});

test("mock: a camper can post once, and the message stays on the tree", async () => {
  const api = noLatency("not-posted");
  const { message: posted } = await api.postMessage(BODY);
  assert.equal(posted.isOwn, true);

  const tree = toTreeData(await api.getTree());
  assert.equal(tree.messages.length, TREE_MAX_MESSAGES);
  assert.deepEqual(tree.ownMessage, posted);
  await assert.rejects(api.postMessage(BODY), { code: "RATE_LIMITED" });
});

test("mock: a failed post adds nothing to the tree", async () => {
  for (const [scenario, code, hasPostedToday] of [
    ["rate-limited", "RATE_LIMITED", true],
    ["validation-error", "VALIDATION_ERROR", false],
  ] as const) {
    const api = noLatency(scenario);
    await assert.rejects(api.postMessage(BODY), { code });
    const tree = toTreeData(await api.getTree());
    assert.equal(tree.ownMessage, null);
    assert.equal(tree.hasPostedToday, hasPostedToday);
  }
});

test("mock: both texts are required and limited after trimming", async () => {
  const api = noLatency("empty");
  const rejectsWith = (body: PostMessageRequest, fields: Array<string>) =>
    assert.rejects(api.postMessage(body), (error) => {
      assert.ok(error instanceof ApiError);
      assert.deepEqual(Object.keys(error.details ?? {}), fields);
      return true;
    });

  await rejectsWith({ ...BODY, name: "  ", content: "\n" }, [
    "name",
    "content",
  ]);
  await rejectsWith(
    { ...BODY, name: "a".repeat(MESSAGE_NAME_MAX_LENGTH + 1) },
    ["name"],
  );
  await rejectsWith(
    { ...BODY, content: "a".repeat(MESSAGE_CONTENT_MAX_LENGTH + 1) },
    ["content"],
  );

  const name = "a".repeat(MESSAGE_NAME_MAX_LENGTH);
  const { message: posted } = await api.postMessage({
    decoration: DECORATIONS[0],
    name: ` ${name} `,
    content: "a".repeat(MESSAGE_CONTENT_MAX_LENGTH),
  });
  assert.equal(posted.name, name);
});
