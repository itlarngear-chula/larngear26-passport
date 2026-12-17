import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { verifyMessageDataApiBoundary } from "../tests/rls/messages-http.mjs";

const api = "http://localhost:3117";
const databaseUrl = process.env.SUPABASE_URL;
assert.equal(databaseUrl, "http://127.0.0.1:55431");
const db = createClient(databaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY);
const anon = createClient(databaseUrl, process.env.IT137_ANON_KEY);
const campers = Array.from({ length: 21 }, (_, i) => ({
  id: randomUUID(),
  lg_id: "TREE-TEST-" + i,
  auth_user_id: null,
  house_id: null,
}));
const [own, other, expired, ...rest] = campers;
const camperAuthId = "ab000000-0000-4000-8000-000000000012";
other.auth_user_id = camperAuthId;
other.house_id = "00000000-0000-4000-8000-000000000002";
rest[0].house_id = "00000000-0000-4000-8000-000000000001";
const adminId = "ab000000-0000-4000-8000-000000000011";

async function data(result) {
  const reply = await result;
  assert.equal(reply.error, null, JSON.stringify(reply.error));
  return reply.data;
}

async function cookie(identity, expiresAt = Date.now() + 86400000) {
  const token = randomBytes(32).toString("base64url");
  await data(
    db.from("camper_login_sessions").insert({
      ...identity,
      expires_at: new Date(expiresAt).toISOString(),
      token_hash: createHash("sha256").update(token).digest("hex"),
    }),
  );
  return "lg_passport_session=" + token;
}

async function request(session, payload, { origin = api, raw = false } = {}) {
  return fetch(api + "/api/messages", {
    method: payload === undefined ? "GET" : "POST",
    headers: {
      ...(session ? { cookie: session } : {}),
      ...(payload === undefined
        ? {}
        : { origin, "content-type": "application/json" }),
    },
    ...(payload === undefined
      ? {}
      : { body: raw ? payload : JSON.stringify(payload) }),
  });
}

async function code(response, status, expected) {
  assert.equal(response.status, status, await response.clone().text());
  const body = await response.json();
  assert.equal(body.error.code, expected);
  return body.error;
}

const payload = { decoration: "bell", name: "  Camper ", content: " hi 😀 " };
await data(db.from("campers").insert(campers));
const ownCookie = await cookie({ camper_id: own.id });
const otherCookie = await cookie({ camper_id: other.id });
const hiddenCookie = await cookie({ camper_id: expired.id });
const expiredCookie = await cookie(
  { camper_id: expired.id },
  Date.now() - 10000,
);
const adminCookie = await cookie({ admin_id: adminId });

await code(await request(), 401, "UNAUTHORIZED");
await code(await request(undefined, payload), 401, "UNAUTHORIZED");
const expiredResponse = await request(expiredCookie);
assert.match(expiredResponse.headers.get("set-cookie"), /Max-Age=0/i);
await code(expiredResponse, 401, "SESSION_EXPIRED");
await code(await request(adminCookie), 403, "FORBIDDEN");
await code(await request(adminCookie, payload), 403, "FORBIDDEN");
await code(
  await request(ownCookie, payload, { origin: "http://different.test" }),
  403,
  "FORBIDDEN",
);
for (const name of ["get_christmas_tree", "has_christmas_tree_post_today"]) {
  assert.ok((await anon.rpc(name, { p_camper_id: own.id })).error);
}
assert.ok((await anon.from("messages").select("id")).error);
console.log("PASS session, role, origin and anonymous Data API boundaries");

const empty = await request(ownCookie);
assert.equal(empty.status, 200);
assert.equal(empty.headers.get("cache-control"), "no-store");
assert.deepEqual(await empty.json(), { messages: [], hasPostedToday: false });
const invalid = await code(
  await request(ownCookie, {
    decoration: "star",
    name: " ",
    content: "😀".repeat(61),
  }),
  400,
  "VALIDATION_ERROR",
);
assert.deepEqual(Object.keys(invalid.details).sort(), [
  "content",
  "decoration",
  "name",
]);
await code(
  await request(ownCookie, "{broken", { raw: true }),
  400,
  "VALIDATION_ERROR",
);
await code(
  await request(ownCookie, " ".repeat(2048), { raw: true }),
  400,
  "VALIDATION_ERROR",
);
console.log("PASS empty feed, field errors, malformed and oversized body");

const posts = await Promise.all([
  request(ownCookie, {
    ...payload,
    author_camper_id: other.id,
    house_id: randomUUID(),
  }),
  request(ownCookie, {
    ...payload,
    author_camper_id: other.id,
    house_id: randomUUID(),
  }),
]);
assert.deepEqual(posts.map((response) => response.status).sort(), [201, 429]);
const created = (await posts.find((response) => response.status === 201).json())
  .message;
assert.deepEqual(created, {
  id: created.id,
  decoration: "bell",
  name: "Camper",
  content: "hi 😀",
  isOwn: true,
});
await code(
  posts.find((response) => response.status === 429),
  429,
  "RATE_LIMITED",
);
await code(await request(ownCookie, {}), 429, "RATE_LIMITED");
const rows = await data(
  db
    .from("messages")
    .select("author_camper_id,house_id")
    .eq("decoration", "bell"),
);
assert.deepEqual(rows, [{ author_camper_id: own.id, house_id: null }]);
console.log(
  "PASS concurrent POST, duplicate precedence, trusted owner and trimmed response",
);

const thaiDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  dateStyle: "short",
});
const day = new Date(Date.now() - 86400000);
assert.notEqual(thaiDate.format(day), thaiDate.format(new Date()));
const special = await data(
  db
    .from("messages")
    .insert(
      [
        {
          kind: "message",
          author_camper_id: other.id,
          decoration: "letter",
          display_name: "Yesterday",
          content: "Old",
          created_at: day.toISOString(),
        },
        {
          kind: "message",
          author_camper_id: expired.id,
          decoration: "cookie",
          display_name: "Hidden",
          content: "Hidden",
          deleted_at: new Date().toISOString(),
        },
        {
          kind: "announcement",
          author_admin_id: adminId,
          content: "Legacy broadcast",
        },
      ],
      { defaultToNull: false },
    )
    .select("id"),
);
await data(
  db.from("messages").insert(
    rest.map((camper) => ({
      kind: "message",
      author_camper_id: camper.id,
      decoration: "candy",
      display_name: "Other",
      content: camper.lg_id,
    })),
  ),
);
const hiddenFeed = await request(hiddenCookie);
assert.equal(hiddenFeed.status, 200);
const hiddenTree = await hiddenFeed.json();
assert.equal(hiddenTree.hasPostedToday, true);
assert.ok(hiddenTree.messages.every((message) => !message.isOwn));
for (const [session, owns] of [
  [ownCookie, true],
  [otherCookie, false],
]) {
  const samples = new Set();
  for (let i = 0; i < 4; i++) {
    const r = await request(session);
    assert.equal(r.status, 200);
    const { messages } = await r.json();
    assert.equal(messages.length, 12);
    assert.equal(new Set(messages.map((item) => item.id)).size, 12);
    assert.equal(messages.filter((item) => item.isOwn).length, Number(owns));
    assert.ok(
      messages.every((item) => !special.some((row) => row.id === item.id)),
    );
    if (owns)
      assert.ok(messages.some((item) => item.id === created.id && item.isOwn));
    samples.add(
      messages
        .map((item) => item.id)
        .sort()
        .join(","),
    );
  }
  assert.ok(samples.size > 1, "feed samples should vary by request");
}
console.log(
  "PASS real feed sampling, 12-item cap, own inclusion, Thai-day and deletion filters",
);

const nextDayPost = await request(otherCookie, {
  decoration: "snowman",
  name: " " + "😀".repeat(5),
  content: "😀".repeat(60) + " ",
});
assert.equal(nextDayPost.status, 201, await nextDayPost.clone().text());
const nextDayMessage = (await nextDayPost.json()).message;
assert.equal(nextDayMessage.isOwn, true);
assert.equal(nextDayMessage.name, "😀".repeat(5));
assert.equal(nextDayMessage.content, "😀".repeat(60));
console.log(
  "PASS yesterday post does not consume the current Thai-day allowance",
);

async function adminRequest(
  path = "",
  { session = adminCookie, method = "GET", body, origin = api } = {},
) {
  return fetch(api + "/api/admin/messages" + path, {
    method,
    headers: {
      cookie: session,
      origin,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function expectJson(response, status) {
  assert.equal(response.status, status, await response.clone().text());
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json();
}

for (const [path, method] of [
  ["", "GET"],
  ["/targets", "GET"],
  ["", "POST"],
  ["/" + created.id, "PATCH"],
  ["/" + created.id, "DELETE"],
]) {
  await code(
    await adminRequest(path, { session: ownCookie, method }),
    403,
    "FORBIDDEN",
  );
}
await code(
  await adminRequest("", { session: expiredCookie }),
  401,
  "SESSION_EXPIRED",
);
await code(
  await adminRequest("/" + created.id, {
    method: "DELETE",
    origin: "http://different.test",
  }),
  403,
  "FORBIDDEN",
);
const { targets } = await expectJson(await adminRequest("/targets"), 200);
assert.equal(targets.length, 9);
assert.deepEqual(targets[0], { id: "all", name: "All houses" });
const house = targets[1].id;
const otherHouse = targets[2].id;

await code(
  await adminRequest("", {
    method: "POST",
    body: { target: randomUUID(), content: "Unknown house" },
  }),
  404,
  "NOT_FOUND",
);
await code(
  await adminRequest("", {
    method: "POST",
    body: { target: house, content: " " },
  }),
  400,
  "VALIDATION_ERROR",
);
for (const query of [
  "?limit=0",
  "?kind=wrong",
  "?before=bnVsbA",
  "?includeDeleted=yes",
  "?target=invalid",
]) {
  await code(await adminRequest(query), 400, "VALIDATION_ERROR");
}

const invalidCalendarCursor = Buffer.from(
  JSON.stringify(["2026-02-30T12:00:00+00:00", created.id]),
).toString("base64url");
await code(
  await adminRequest("?before=" + invalidCalendarCursor),
  400,
  "VALIDATION_ERROR",
);

const tied = await data(
  db
    .from("messages")
    .insert(
      ["Tie 1", "Tie 2"].map((content) => ({
        kind: "announcement",
        author_admin_id: adminId,
        content,
        created_at: "2026-01-01T00:00:00.123456+00:00",
      })),
    )
    .select("id"),
);
const housePost = (
  await expectJson(
    await adminRequest("", {
      method: "POST",
      body: { target: house, content: "  House announcement " },
    }),
    201,
  )
).item;
const broadcast = (
  await expectJson(
    await adminRequest("", {
      method: "POST",
      body: {
        target: "all",
        content: "Camp announcement",
        author_admin_id: randomUUID(),
      },
    }),
    201,
  )
).item;
assert.equal(housePost.target, house);
assert.equal(housePost.content, "House announcement");
assert.equal(broadcast.target, "all");
assert.equal(broadcast.decoration, null);
assert.deepEqual(
  await data(
    db
      .from("messages")
      .select("house_id,author_admin_id")
      .eq("id", broadcast.id),
  ),
  [{ house_id: null, author_admin_id: adminId }],
);
const houseFeed = (
  await expectJson(
    await adminRequest("?kind=announcement&target=" + house),
    200,
  )
).items;
assert.deepEqual(
  houseFeed.map((row) => row.id),
  [housePost.id],
);
assert.deepEqual(
  (await expectJson(await adminRequest("?target=" + otherHouse), 200)).items,
  [],
);
const broadcasts = (await expectJson(await adminRequest("?target=all"), 200))
  .items;
assert.ok(broadcasts.some((row) => row.id === broadcast.id));
assert.ok(
  broadcasts.every(
    (row) => row.kind === "announcement" && row.target === "all",
  ),
);

const all = [];
let cursor;
do {
  const query =
    "?limit=3" + (cursor ? "&before=" + encodeURIComponent(cursor) : "");
  const page = await expectJson(await adminRequest(query), 200);
  all.push(...page.items);
  cursor = page.nextCursor;
  assert.ok(all.length <= 40);
} while (cursor);
const treeItem = all.find((row) => row.id === created.id);
assert.equal(treeItem.decoration, "bell");
assert.equal(treeItem.target, null);
assert.equal(treeItem.author.displayName, "Camper");
assert.equal(all.length, new Set(all.map((row) => row.id)).size);
const activeCount = await data(
  db.from("messages").select("id").is("deleted_at", null),
);
assert.equal(all.length, activeCount.length);
assert.deepEqual(
  all
    .filter((row) => tied.some((tie) => tie.id === row.id))
    .map((row) => row.id),
  tied
    .map((row) => row.id)
    .sort()
    .reverse(),
);
console.log(
  "PASS Admin authorization, targets, announcements, broadcast filters and pagination",
);

await code(
  await adminRequest("/" + created.id, {
    method: "PATCH",
    body: { content: "😀".repeat(61) },
  }),
  400,
  "VALIDATION_ERROR",
);
const edited = (
  await expectJson(
    await adminRequest("/" + created.id, {
      method: "PATCH",
      body: { content: " Edited tree post ", decoration: "sock" },
    }),
    200,
  )
).item;
assert.equal(edited.content, "Edited tree post");
assert.equal(edited.decoration, "bell");
assert.ok(edited.editedAt);
const editedBroadcast = (
  await expectJson(
    await adminRequest("/" + broadcast.id, {
      method: "PATCH",
      body: { content: "Edited broadcast" },
    }),
    200,
  )
).item;
assert.equal(editedBroadcast.content, "Edited broadcast");
await verifyMessageDataApiBoundary({
  databaseUrl,
  anon,
  db,
  ownId: own.id,
  camperAuthId,
  adminAuthId: "ab000000-0000-4000-8000-000000000010",
  messageId: created.id,
});
const visitorFeed = await expectJson(await request(otherCookie), 200);
assert.deepEqual(
  visitorFeed.messages.filter((row) => row.isOwn).map((row) => row.id),
  [nextDayMessage.id],
);
// Camper edit and delete routes are absent for every caller.
for (const method of ["PATCH", "DELETE"]) {
  const response = await fetch(api + "/api/messages/" + created.id, {
    method,
    headers: {
      cookie: otherCookie,
      origin: api,
      "content-type": "application/json",
    },
    ...(method === "PATCH"
      ? { body: JSON.stringify({ decoration: "sock" }) }
      : {}),
  });
  assert.equal(response.status, 404);
}
// Keep the sample small enough that the cross-house fixture is always returned.
await data(
  db
    .from("messages")
    .update({ deleted_at: new Date().toISOString() })
    .in(
      "author_camper_id",
      rest.slice(1).map((camper) => camper.id),
    ),
);
const legacyHouseRow = await data(
  db
    .from("messages")
    .insert({
      kind: "message",
      house_id: rest[0].house_id,
      author_camper_id: rest[0].id,
      content: "Legacy house message",
    })
    .select("id")
    .single(),
);
const sharedFeed = await expectJson(await request(otherCookie), 200);
assert.ok(sharedFeed.messages.every((row) => row.id !== legacyHouseRow.id));
const crossHouseRow = await data(
  db
    .from("messages")
    .select("id")
    .eq("author_camper_id", rest[0].id)
    .not("decoration", "is", null)
    .single(),
);
assert.ok(
  sharedFeed.messages.some((row) => row.id === crossHouseRow.id && !row.isOwn),
);
const crossHouseCookie = await cookie({ camper_id: rest[0].id });
const ownerFeed = await expectJson(await request(crossHouseCookie), 200);
assert.ok(
  ownerFeed.messages.some((row) => row.id === crossHouseRow.id && row.isOwn),
);
const preservedTreeEntry = await data(
  db
    .from("messages")
    .select("decoration,deleted_at")
    .eq("id", created.id)
    .single(),
);
assert.deepEqual(preservedTreeEntry, { decoration: "bell", deleted_at: null });
console.log("PASS Camper cannot mutate another Camper decoration via app API");
const deletes = await Promise.all([
  adminRequest("/" + created.id, { method: "DELETE" }),
  adminRequest("/" + created.id, { method: "DELETE" }),
]);
assert.deepEqual(deletes.map((r) => r.status).sort(), [204, 404]);
await code(
  deletes.find((r) => r.status === 404),
  404,
  "NOT_FOUND",
);
assert.equal(await deletes.find((r) => r.status === 204).text(), "");
const audit = await data(
  db
    .from("messages")
    .select("deleted_at,deleted_by_admin_id")
    .eq("id", created.id)
    .single(),
);
assert.equal(audit.deleted_by_admin_id, adminId);
assert.ok(audit.deleted_at);
await code(
  await adminRequest("/" + created.id, {
    method: "PATCH",
    body: { content: "Too late" },
  }),
  404,
  "NOT_FOUND",
);
const activeItems = (await expectJson(await adminRequest("?limit=100"), 200))
  .items;
assert.ok(!activeItems.some((row) => row.id === created.id));
const allItems = (
  await expectJson(await adminRequest("?limit=100&includeDeleted=true"), 200)
).items;
assert.equal(
  allItems.find((row) => row.id === created.id).deletedAt,
  audit.deleted_at,
);
const camperFeed = await expectJson(await request(ownCookie), 200);
assert.equal(camperFeed.hasPostedToday, true);
assert.ok(
  camperFeed.messages.every((row) => row.id !== created.id && !row.isOwn),
);
await code(await request(ownCookie, payload), 429, "RATE_LIMITED");
console.log(
  "PASS Admin editing, soft-delete race, audit actor, deleted filter and Camper refresh",
);

// Announcements are scoped independently of the shared decoration tree.
await data(db.from("campers").update({ house_id: house }).eq("id", own.id));
await data(
  db.from("campers").update({ house_id: otherHouse }).eq("id", other.id),
);
const unassignedCookie = await cookie({ camper_id: rest[1].id });
function announcements(session, query = "") {
  return fetch(api + "/api/messages/announcements" + query, {
    headers: session ? { cookie: session } : {},
  });
}
await code(await announcements(), 401, "UNAUTHORIZED");
await code(await announcements(adminCookie), 403, "FORBIDDEN");
await code(await announcements(expiredCookie), 401, "SESSION_EXPIRED");
const ownAnnouncements = (await expectJson(await announcements(ownCookie), 200))
  .announcements;
assert.ok(
  ownAnnouncements.some(
    (entry) => entry.id === housePost.id && !entry.isBroadcast,
  ),
);
assert.ok(
  ownAnnouncements.some(
    (entry) =>
      entry.id === broadcast.id &&
      entry.isBroadcast &&
      entry.content === "Edited broadcast",
  ),
);
for (const session of [otherCookie, unassignedCookie]) {
  const visible = (
    await expectJson(await announcements(session, "?house_id=" + house), 200)
  ).announcements;
  assert.ok(visible.some((entry) => entry.id === broadcast.id));
  assert.ok(
    visible.every(
      (entry) =>
        entry.isBroadcast &&
        entry.id !== housePost.id &&
        entry.id !== created.id,
    ),
  );
}
assert.equal(
  (await adminRequest("/" + broadcast.id, { method: "DELETE" })).status,
  204,
);
assert.equal(
  (await adminRequest("/" + housePost.id, { method: "DELETE" })).status,
  204,
);
const refreshed = (await expectJson(await announcements(ownCookie), 200))
  .announcements;
assert.ok(
  refreshed.every(
    (entry) => entry.id !== housePost.id && entry.id !== broadcast.id,
  ),
);
console.log(
  "PASS Camper house announcements, camp-wide broadcasts, spoofed filters and soft deletion",
);
