import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const api = "http://localhost:3117";
const databaseUrl = process.env.SUPABASE_URL;
assert.equal(databaseUrl, "http://127.0.0.1:55431");
const db = createClient(databaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY);
const anon = createClient(databaseUrl, process.env.IT137_ANON_KEY);
const campers = Array.from({ length: 21 }, (_, i) => ({
  id: randomUUID(),
  lg_id: "TREE-TEST-" + i,
}));
const [own, other, expired, ...rest] = campers;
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
