import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const fallbackId = "00000000-0000-4000-8000-000000000001";
const adminAuthId = "00000000-0000-4000-8000-000000000002";
let accountMode = "valid";
let authLookups: Array<string> = [];
let deleted: string | undefined;
let fallbackMode = "valid";
let known = true;
let role = "staff";
let upstreamStatus = 0;
let returnedId = adminAuthId;
let signoutFailure = false;
let limitedAt = 0;
let rpcFailure = false;
let sessionFailure = false;
let calls: Array<Record<string, unknown>> = [];
let studentLookups = 0;
let passwordCalls: Array<{ email: string; password: string }> = [];
let stored: Record<string, unknown> | undefined;
let forwarded: string | undefined;
let signouts = 0;
const database = {
  rpc: async (_name: string, args: Record<string, unknown>) => {
    calls.push(args);
    return {
      data: calls.length === limitedAt ? 900 : 0,
      error: rpcFailure ? new Error("stub limiter failure") : null,
    };
  },
  from: () => ({
    delete: () => ({
      eq: async (_key: string, value: string) => {
        deleted = value;
        return { error: null };
      },
    }),
    select: () => ({
      eq: (key: string) => ({
        maybeSingle: async () => {
          if (key === "auth_user_id")
            return {
              data: fallbackMode === "privileged" ? { id: "bad-admin" } : null,
              error:
                fallbackMode === "lookup-error"
                  ? new Error("stub failure")
                  : null,
            };
          studentLookups++;
          return {
            data: known
              ? { id: "admin-1", auth_user_id: adminAuthId, role }
              : null,
            error: null,
          };
        },
      }),
    }),
    insert: async (value: Record<string, unknown>) => {
      stored = value;
      return { error: sessionFailure ? new Error("stub failure") : null };
    },
  }),
  auth: {
    admin: {
      getUserById: async (id: string) => {
        authLookups.push(id);
        if (id === fallbackId)
          return {
            data: {
              user:
                fallbackMode === "missing"
                  ? null
                  : {
                      id,
                      email:
                        fallbackMode === "no-email"
                          ? undefined
                          : "fallback@example.test",
                    },
            },
            error: fallbackMode === "missing" ? new Error("not found") : null,
          };
        if (accountMode === "throws")
          throw new Error("stub account lookup failure");
        return {
          data: {
            user: {
              id,
              email:
                accountMode === "no-email" ? undefined : "admin@example.test",
            },
          },
          error:
            accountMode === "lookup-error" ? new Error("stub failure") : null,
        };
      },
    },
  },
};
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: (
      _url: string,
      key: string,
      options: { global?: { headers: Record<string, string> } },
    ) => {
      if (!key.startsWith("sb_secret_")) return database;
      forwarded = options.global?.headers["Sb-Forwarded-For"];
      return {
        auth: {
          signInWithPassword: async (credentials: {
            email: string;
            password: string;
          }) => {
            passwordCalls.push(credentials);
            return {
              data: { user: { id: returnedId } },
              error: upstreamStatus ? { status: upstreamStatus } : null,
            };
          },
          signOut: async () => {
            signouts++;
            return { error: signoutFailure ? new Error("stub failure") : null };
          },
        },
      };
    },
  },
});
const { POST } = await import("../src/app/api/auth/admin/login/route.ts");
const request = (
  identifier = "00123",
  password = "correct-password",
  ip = "2001:db8:1:2::1234",
) =>
  new Request("http://localhost/api/auth/admin/login", {
    method: "POST",
    headers: {
      origin: "http://localhost",
      "content-type": "application/json",
      "x-test-ip": ip,
    },
    body: JSON.stringify({ identifier, password }),
  });
beforeEach(() => {
  process.env.SUPABASE_URL = "http://localhost:54321";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
  process.env.SUPABASE_AUTH_SECRET_KEY = "sb_secret_test-only";
  process.env.ADMIN_LOGIN_FALLBACK_USER_ID = fallbackId;
  process.env.AUTH_TRUSTED_IP_HEADER = "x-test-ip";
  accountMode = "valid";
  authLookups = [];
  deleted = undefined;
  fallbackMode = "valid";
  known = true;
  role = "staff";
  upstreamStatus = 0;
  returnedId = adminAuthId;
  signoutFailure = false;
  limitedAt = 0;
  rpcFailure = false;
  sessionFailure = false;
  calls = [];
  studentLookups = 0;
  passwordCalls = [];
  stored = undefined;
  forwarded = undefined;
  signouts = 0;
});
test("valid admin receives app session, full IP forwarded but /64 rate-limited", async () => {
  const response = await POST(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    user: { role: "admin", id: "admin-1", adminRole: "staff" },
  });
  assert.equal(stored?.admin_id, "admin-1");
  assert.equal(stored?.camper_id, null);
  assert.equal(forwarded, "2001:db8:1:2::1234");
  assert.equal(
    calls[0].bucket_key,
    createHash("sha256").update("admin:ip:2001:db8:1:2::/64").digest("hex"),
  );
  assert.equal(
    calls[1].bucket_key,
    createHash("sha256").update("admin:student:00123").digest("hex"),
  );
  assert.equal(calls[0].max_attempts, 30);
  assert.equal(calls[1].max_attempts, 5);
  assert.equal(signouts, 1);
  assert.match(response.headers.get("set-cookie")!, /HttpOnly/i);
});
test("unknown student ID and wrong password are indistinguishable", async () => {
  upstreamStatus = 400;
  known = false;
  const unknown = await POST(request("99999"));
  assert.equal(passwordCalls[0].email, "fallback@example.test");
  assert.deepEqual(authLookups, [fallbackId, fallbackId]);
  authLookups = [];
  known = true;
  const wrong = await POST(request());
  assert.equal(passwordCalls[1].email, "admin@example.test");
  assert.deepEqual(authLookups, [fallbackId, adminAuthId]);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.status, 401);
  assert.deepEqual(await unknown.json(), await wrong.json());
  assert.equal(stored, undefined);
});
for (const mode of ["missing", "no-email", "privileged", "lookup-error"])
  test(`fallback ${mode} fails uniformly before supplied ID lookup`, async () => {
    fallbackMode = mode;
    for (const id of ["00123", "99999"]) {
      const response = await POST(request(id));
      assert.equal(response.status, 500);
      assert.equal((await response.json()).error.code, "INTERNAL_ERROR");
    }
    assert.equal(studentLookups, 0);
    assert.equal(passwordCalls.length, 0);
    assert.equal(stored, undefined);
  });
test("fallback or unrelated Auth success and invalid roles cannot become Admin", async () => {
  known = false;
  returnedId = fallbackId;
  assert.equal((await POST(request())).status, 401);
  known = true;
  returnedId = "unrelated";
  assert.equal((await POST(request())).status, 401);
  returnedId = adminAuthId;
  role = "camper";
  assert.equal((await POST(request())).status, 401);
  assert.equal(stored, undefined);
});
for (const status of [400, 401, 403, 429, 500])
  test(`upstream ${status} mapping`, async () => {
    upstreamStatus = status;
    const response = await POST(request());
    assert.equal(
      response.status,
      status === 429 ? 429 : status === 500 ? 500 : 401,
    );
    if (status === 429) assert.equal(response.headers.get("retry-after"), "60");
    assert.equal(stored, undefined);
  });
for (const at of [1, 2])
  test(`rate limit bucket ${at} blocks before password verification`, async () => {
    limitedAt = at;
    const response = await POST(request());
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "900");
    assert.equal(passwordCalls.length, 0);
    assert.equal(studentLookups, 0);
  });
test("limiter, signout and session-store failures fail closed", async () => {
  rpcFailure = true;
  assert.equal((await POST(request())).status, 500);
  assert.equal(passwordCalls.length, 0);
  rpcFailure = false;
  signoutFailure = true;
  assert.equal((await POST(request())).status, 500);
  assert.equal(stored, undefined);
  signoutFailure = false;
  sessionFailure = true;
  const response = await POST(request());
  assert.equal(response.status, 500);
  assert.equal(response.headers.get("set-cookie"), null);
});
test("invalid configuration and request boundaries", async () => {
  process.env.SUPABASE_AUTH_SECRET_KEY = "legacy-jwt";
  assert.equal((await POST(request())).status, 500);
  process.env.SUPABASE_AUTH_SECRET_KEY = "sb_secret_test-only";
  assert.equal((await POST(request("bad-id"))).status, 401);
  assert.equal((await POST(request("00123", "ก".repeat(25)))).status, 401);
  assert.equal(
    (
      await POST(
        new Request("http://localhost", {
          method: "POST",
          headers: {
            origin: "http://localhost",
            "content-type": "application/json",
            "x-test-ip": "192.0.2.1",
          },
          body: "x".repeat(1025),
        }),
      )
    ).status,
    413,
  );
  assert.equal(passwordCalls.length, 0);
});

for (const mode of ["no-email", "lookup-error", "throws"]) {
  test(`broken Admin account ${mode} still checks fallback password and returns 401`, async () => {
    accountMode = mode;
    upstreamStatus = 400;
    const response = await POST(request());
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      error: { code: "INVALID_CREDENTIALS" },
    });
    assert.equal(passwordCalls[0].email, "fallback@example.test");
    assert.deepEqual(authLookups, [fallbackId, adminAuthId]);
    assert.equal(stored, undefined);
  });
}
test("broken Admin cannot receive a session even if fallback verification succeeds", async () => {
  accountMode = "no-email";
  returnedId = adminAuthId;
  const response = await POST(request());
  assert.equal(response.status, 401);
  assert.equal(signouts, 1);
  assert.equal(stored, undefined);
});
test("Admin login retires old session only after valid credentials", async () => {
  const token = "b".repeat(43);
  const make = () => {
    const req = request();
    req.headers.set("cookie", `lg_passport_session=${token}`);
    return req;
  };
  upstreamStatus = 400;
  assert.equal((await POST(make())).status, 401);
  assert.equal(deleted, undefined);
  upstreamStatus = 0;
  assert.equal((await POST(make())).status, 200);
  assert.equal(deleted, createHash("sha256").update(token).digest("hex"));
});
test("cross-origin Admin login has no Auth or database side effects", async () => {
  const req = request();
  req.headers.set("origin", "http://attacker.test");
  const response = await POST(req);
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
  assert.equal(authLookups.length, 0);
  assert.equal(passwordCalls.length, 0);
  assert.equal(stored, undefined);
  assert.equal(deleted, undefined);
});
