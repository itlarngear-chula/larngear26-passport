import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const calls: Array<Record<string, unknown>> = [];
let retry = 0;
let found = true;
let birthDate = "2007-02-01";
let inserted: Record<string, unknown> | undefined;
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      rpc: async (_name: string, args: Record<string, unknown>) => {
        calls.push(args);
        return { data: calls.length === 3 ? retry : 0, error: null };
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: found
                ? {
                    id: "camper-1",
                    lg_id: "LG-001",
                    first_name: null,
                    last_name: null,
                    nickname: null,
                    house_id: null,
                    camper_login_credentials: { birth_date: birthDate },
                  }
                : null,
              error: null,
            }),
          }),
        }),
        insert: async (value: Record<string, unknown>) => {
          inserted = value;
          return { error: null };
        },
      }),
    }),
  },
});
const { POST } = await import("../src/app/api/auth/camper/login/route.ts");
process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
process.env.CAMPER_SESSION_TTL_SECONDS = "604800";
process.env.AUTH_TRUSTED_IP_HEADER = "x-test-ip";
const request = (
  body = JSON.stringify({ identifier: "LG-001", password: "01022550" }),
) =>
  new Request("http://localhost/api/auth/camper/login", {
    method: "POST",
    headers: { "content-type": "application/json", "x-test-ip": "192.0.2.1" },
    body,
  });
test("login uses short pair bucket and daily account cap; stores only token hash", async () => {
  const response = await POST(request());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.role, "camper");
  assert.equal(
    calls[1].bucket_key,
    createHash("sha256").update("lg-ip:LG-001:192.0.2.1").digest("hex"),
  );
  assert.equal(calls[2].window_seconds, 86400);
  assert.equal(calls[2].max_attempts, 20);
  assert.match(String(inserted?.token_hash), /^[a-f0-9]{64}$/);
  assert.match(response.headers.get("set-cookie")!, /HttpOnly/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
});
test("unknown account and wrong birthday return identical responses", async () => {
  calls.length = 0;
  found = false;
  const unknown = await POST(request());
  calls.length = 0;
  found = true;
  birthDate = "2007-02-02";
  const wrong = await POST(request());
  assert.equal(unknown.status, 401);
  assert.equal(wrong.status, 401);
  assert.deepEqual(await unknown.json(), await wrong.json());
  birthDate = "2007-02-01";
});
test("daily limit returns retry header without issuing a session", async () => {
  calls.length = 0;
  retry = 86400;
  inserted = undefined;
  const response = await POST(request());
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "86400");
  assert.equal(inserted, undefined);
  retry = 0;
});
test("oversize and invalid input do not create sessions", async () => {
  calls.length = 0;
  inserted = undefined;
  assert.equal((await POST(request("x".repeat(1025)))).status, 413);
  assert.equal((await POST(request("{"))).status, 401);
  assert.equal(inserted, undefined);
});
