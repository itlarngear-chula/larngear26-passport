import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
let deleted: string | undefined;
let stateful = false;
const buckets = new Map<string, number>();
const calls: Array<Record<string, unknown>> = [];
let retry = 0;
let found = true;
let deactivated = false;
let deactivatedDuringLogin = false;
let birthDate = "2007-02-01";
let inserted: Record<string, unknown> | undefined;
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      rpc: async (_name: string, args: Record<string, unknown>) => {
        calls.push(args);
        if (stateful) {
          const key = String(args.bucket_key);
          const attempts = (buckets.get(key) ?? 0) + 1;
          buckets.set(key, attempts);
          return {
            data:
              attempts > Number(args.max_attempts)
                ? Number(args.window_seconds)
                : 0,
            error: null,
          };
        }
        return { data: calls.length === 3 ? retry : 0, error: null };
      },
      from: () => ({
        delete: () => ({
          eq: async (_key: string, value: string) => {
            deleted = value;
            return { error: null };
          },
        }),
        select: () => ({
          eq: () => ({
            is: (column: string, value: null) => {
              assert.equal(column, "deactivated_at");
              assert.equal(value, null);
              return {
                maybeSingle: async () => ({
                  data:
                    found && !deactivated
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
              };
            },
          }),
        }),
        insert: async (value: Record<string, unknown>) => {
          if (deactivatedDuringLogin) return { error: { code: "PDA01" } };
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
process.env.AUTH_TRUSTED_IP_HEADER = "x-test-ip";
const request = (
  body = JSON.stringify({ identifier: "LG-001", password: "01022550" }),
) =>
  new Request("http://localhost/api/auth/camper/login", {
    method: "POST",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
      "x-test-ip": "192.0.2.1",
    },
    body,
  });
beforeEach(() => {
  calls.length = 0;
  retry = 0;
  found = true;
  deactivated = false;
  deactivatedDuringLogin = false;
  birthDate = "2007-02-01";
  inserted = undefined;
  deleted = undefined;
  stateful = false;
  buckets.clear();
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

test("100 distinct campers sharing an IP can sign in; the 301st IP attempt is limited", async () => {
  stateful = true;
  for (let i = 0; i < 100; i++) {
    const response = await POST(
      request(JSON.stringify({ identifier: `LG-${i}`, password: "01022550" })),
    );
    assert.equal(response.status, 200);
  }
  assert.equal(calls[0].max_attempts, 300);
  const ipHash = createHash("sha256").update("ip:192.0.2.1").digest("hex");
  buckets.set(ipHash, 300);
  inserted = undefined;
  const response = await POST(request());
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "900");
  assert.equal(inserted, undefined);
});

test("Camper login revokes old token only after credentials succeed", async () => {
  const token = "a".repeat(43);
  const make = () => {
    const req = request();
    req.headers.set("cookie", `lg_passport_session=${token}`);
    return req;
  };
  found = false;
  assert.equal((await POST(make())).status, 401);
  assert.equal(deleted, undefined);
  found = true;
  calls.length = 0;
  assert.equal((await POST(make())).status, 200);
  assert.equal(deleted, createHash("sha256").update(token).digest("hex"));
});
test("cross-origin Camper login is rejected before database or cookie writes", async () => {
  const req = request();
  req.headers.set("origin", "http://attacker.test");
  const response = await POST(req);
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
  assert.equal(inserted, undefined);
  assert.equal(deleted, undefined);
  assert.equal(response.headers.get("set-cookie"), null);
});

test("deactivated camper cannot sign in until reactivated", async () => {
  deactivated = true;
  const blocked = await POST(request());
  assert.equal(blocked.status, 401);
  assert.equal(blocked.headers.get("set-cookie"), null);
  assert.equal(inserted, undefined);
  deactivated = false;
  assert.equal((await POST(request())).status, 200);
});

test("deactivation between lookup and issuance returns invalid credentials", async () => {
  deactivatedDuringLogin = true;
  const blocked = await POST(request());
  assert.equal(blocked.status, 401);
  assert.deepEqual(await blocked.json(), {
    error: { code: "INVALID_CREDENTIALS" },
  });
  assert.equal(blocked.headers.get("set-cookie"), null);
});
