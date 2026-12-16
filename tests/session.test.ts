import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
let row: Record<string, unknown> | null = null;
let failure = false;
let reads = 0;
let deleted: string | undefined;
let inserted: Record<string, unknown> | undefined;
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: () => ({
        select: () => ({
          eq: (_key: string, value: string) => ({
            maybeSingle: async () => {
              reads++;
              assert.match(value, /^[a-f0-9]{64}$/);
              return {
                data: row,
                error: failure ? new Error("stub read failure") : null,
              };
            },
          }),
        }),
        insert: async (value: Record<string, unknown>) => {
          inserted = value;
          return { error: failure ? new Error("stub write failure") : null };
        },
        delete: () => ({
          eq: async (_key: string, value: string) => {
            deleted = value;
            row = null;
            return { error: failure ? new Error("stub delete failure") : null };
          },
        }),
      }),
    }),
  },
});
const { readSession, issueSession, revokePreviousSession } =
  await import("../src/lib/auth/session.ts");
const { requireAuth, requireCamper, requireAdmin } =
  await import("../src/lib/auth/guards.ts");
const { POST: logout } = await import("../src/app/api/auth/logout/route.ts");
const { GET: me } = await import("../src/app/api/auth/me/route.ts");
process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
const token = "a".repeat(43);
const request = (value: string | null = token) =>
  new NextRequest("http://localhost/api/auth/me", {
    headers:
      value === null
        ? { origin: "http://localhost" }
        : {
            origin: "http://localhost",
            cookie: `lg_passport_session=${value}`,
          },
  });
const camper = {
  id: "camper-1",
  lg_id: "LG-001",
  first_name: null,
  last_name: null,
  nickname: "Camper",
  house_id: "house-1",
};
beforeEach(() => {
  row = null;
  failure = false;
  reads = 0;
  deleted = undefined;
  inserted = undefined;
});
test("missing, malformed and revoked tokens are unauthorized", async () => {
  for (const value of [null, "short", "!".repeat(43)])
    assert.deepEqual(await readSession(request(value)), { status: "missing" });
  assert.equal(reads, 0);
  const auth = await requireAuth(request());
  assert.equal(auth.ok, false);
  if (!auth.ok) {
    assert.equal(auth.response.status, 401);
    assert.deepEqual(await auth.response.json(), {
      error: { code: "UNAUTHORIZED" },
    });
  }
});
test("expiry boundary is inclusive, clears cookie, never extends the session", async () => {
  const clock = mock.method(Date, "now", () => 2000000000000);
  try {
    row = {
      expires_at: new Date(Date.now()).toISOString(),
      camper,
      admin: null,
    };
    const auth = await requireAuth(request());
    assert.equal(auth.ok, false);
    if (!auth.ok) {
      assert.equal(auth.response.status, 401);
      assert.equal((await auth.response.json()).error.code, "SESSION_EXPIRED");
      assert.match(auth.response.headers.get("set-cookie")!, /Max-Age=0/i);
    }
    row.expires_at = new Date(Date.now() + 1).toISOString();
    assert.equal((await readSession(request())).status, "active");
    assert.equal(inserted, undefined);
  } finally {
    clock.mock.restore();
  }
});
test("camper and admin identity mapping and cross-role guards", async () => {
  row = {
    expires_at: new Date(Date.now() + 60000).toISOString(),
    camper,
    admin: null,
  };
  assert.equal((await requireCamper(request())).ok, true);
  const forbiddenAdmin = await requireAdmin(request());
  assert.equal(forbiddenAdmin.ok, false);
  if (!forbiddenAdmin.ok) assert.equal(forbiddenAdmin.response.status, 403);
  const response = await me(request());
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.houseId, "house-1");
  row = { ...row, camper: null, admin: { id: "admin-1", role: "super_admin" } };
  const admin = await requireAdmin(request());
  assert.equal(admin.ok, true);
  if (admin.ok) assert.equal(admin.user.adminRole, "super_admin");
  const forbiddenCamper = await requireCamper(request());
  assert.equal(forbiddenCamper.ok, false);
  if (!forbiddenCamper.ok) assert.equal(forbiddenCamper.response.status, 403);
});
test("database read failure is 500 and never authorizes", async () => {
  failure = true;
  const auth = await requireAuth(request());
  assert.equal(auth.ok, false);
  if (!auth.ok) assert.equal(auth.response.status, 500);
});
test("session issuance hashes token, enforces role TTL and cookie grace", async () => {
  const clock = mock.method(Date, "now", () => 2000000000000);
  try {
    for (const role of ["camper", "admin"] as const) {
      const response = NextResponse.json({});
      await issueSession(response, { role, id: "identity" });
      const cookie = response.cookies.get("lg_passport_session")!;
      const ttl = (role === "camper" ? 7 : 1) * 86400000;
      assert.equal(
        inserted?.expires_at,
        new Date(Date.now() + ttl).toISOString(),
      );
      assert.equal(
        inserted?.token_hash,
        createHash("sha256").update(cookie.value).digest("hex"),
      );
      assert.equal(inserted?.[role + "_id"], "identity");
      assert.equal(
        new Date(cookie.expires!).getTime(),
        Date.now() + ttl + 7 * 86400000,
      );
      assert.equal(cookie.httpOnly, true);
      assert.equal(cookie.sameSite, "lax");
    }
    failure = true;
    const response = NextResponse.json({});
    await assert.rejects(
      issueSession(response, { role: "camper", id: "identity" }),
    );
    assert.equal(response.cookies.get("lg_passport_session"), undefined);
  } finally {
    clock.mock.restore();
  }
});
test("logout revokes hash and clears cookie; repeated and missing logout are safe", async () => {
  row = {
    expires_at: new Date(Date.now() + 60000).toISOString(),
    camper,
    admin: null,
  };
  for (const req of [request(), request(), request(null)]) {
    const response = await logout(req);
    assert.equal(response.status, 204);
    assert.match(response.headers.get("set-cookie")!, /Max-Age=0/i);
  }
  assert.equal(deleted, createHash("sha256").update(token).digest("hex"));
  assert.equal((await readSession(request())).status, "missing");
});
test("failed logout still clears cookie on its 500 response", async () => {
  failure = true;
  const response = await logout(request());
  assert.equal(response.status, 500);
  assert.match(response.headers.get("set-cookie")!, /Max-Age=0/i);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("successful re-login retires only the cookie's old token; absent and malformed cookies do nothing", async () => {
  for (const value of [null, "bad-token"])
    await revokePreviousSession(request(value));
  assert.equal(deleted, undefined);
  await revokePreviousSession(request());
  assert.equal(deleted, createHash("sha256").update(token).digest("hex"));
});
test("previous-session revocation failure is best effort and does not prevent new issuance", async () => {
  failure = true;
  await assert.doesNotReject(revokePreviousSession(request()));
  failure = false;
  const response = NextResponse.json({});
  await issueSession(response, { role: "camper", id: "new-user" });
  assert.equal(inserted?.camper_id, "new-user");
});
test("cross-origin logout cannot revoke a session or clear its cookie", async () => {
  const response = await logout(
    new NextRequest("http://localhost/api/auth/logout", {
      method: "POST",
      headers: {
        origin: "http://attacker.test",
        cookie: `lg_passport_session=${token}`,
      },
    }),
  );
  assert.equal(response.status, 403);
  assert.equal(deleted, undefined);
  assert.equal(response.headers.get("set-cookie"), null);
});

test("a retained session for a deactivated camper is rejected and cleared", async () => {
  row = {
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    camper: { ...camper, deactivated_at: "2026-12-16T00:00:00Z" },
    admin: null,
  };
  assert.deepEqual(await readSession(request()), { status: "expired" });
  const response = await me(request());
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    error: { code: "SESSION_EXPIRED" },
  });
  assert.match(response.headers.get("set-cookie") ?? "", /Max-Age=0/i);
});
