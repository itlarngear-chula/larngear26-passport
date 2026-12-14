import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function localAuthenticatedToken(subject) {
  const secret = process.env.IT139_TEST_JWT_SECRET;
  assert.ok(secret, "Local JWT signing fixture is required");
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({
      role: "authenticated",
      aud: "authenticated",
      sub: subject,
      exp: Math.floor(Date.now() / 1000) + 120,
    }),
  ].join(".");
  return (
    unsigned +
    "." +
    createHmac("sha256", secret).update(unsigned).digest("base64url")
  );
}

export async function verifyMessageDataApiBoundary({
  databaseUrl,
  anon,
  db,
  ownId,
  camperAuthId,
  adminAuthId,
  messageId,
}) {
  assert.equal(databaseUrl, "http://127.0.0.1:55431");
  const key = process.env.IT137_ANON_KEY;
  assert.ok(key);
  const roles = [
    ["anon", anon, 401],
    ...[camperAuthId, adminAuthId].map((subject) => [
      "authenticated",
      createClient(databaseUrl, key, {
        accessToken: async () => localAuthenticatedToken(subject),
      }),
      403,
    ]),
  ];

  function snapshot() {
    return db
      .from("messages")
      .select("id,kind,author_camper_id,content,decoration,deleted_at")
      .order("id");
  }
  const before = await snapshot();
  assert.equal(before.error, null);
  assert.ok(
    before.data.some((row) => row.id === messageId && row.deleted_at === null),
  );

  for (const [role, client, status] of roles) {
    const attempts = [
      ["select", () => client.from("messages").select("*").eq("id", messageId)],
      [
        "insert",
        () =>
          client.from("messages").insert({
            kind: "message",
            author_camper_id: ownId,
            decoration: "sock",
            display_name: "Direct",
            content: "Unexpected write",
          }),
      ],
      [
        "update",
        () =>
          client
            .from("messages")
            .update({ decoration: "sock" })
            .eq("id", messageId),
      ],
      ["delete", () => client.from("messages").delete().eq("id", messageId)],
      [
        "tree feed RPC",
        () => client.rpc("get_christmas_tree", { p_camper_id: ownId }),
      ],
      [
        "quota RPC",
        () =>
          client.rpc("has_christmas_tree_post_today", { p_camper_id: ownId }),
      ],
      ["trim RPC", () => client.rpc("tree_trim", { value: " text " })],
      ["length RPC", () => client.rpc("tree_text_length", { value: "text" })],
    ];
    for (const [operation, run] of attempts) {
      const response = await run();
      assert.equal(response.status, status, role + " " + operation);
      assert.equal(response.error?.code, "42501", role + " " + operation);
      assert.equal(response.data, null);
    }
  }

  const after = await snapshot();
  assert.equal(after.error, null);
  assert.deepEqual(after.data, before.data);
  console.log(
    "PASS anon and authenticated client roles cannot read/write messages or call tree RPCs",
  );
}
