import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import {
  buildLoginRedirectPath,
  matchRouteGroup,
  sanitizeReturnTo,
} from "@/config/routes";
import { evaluateRouteAccess } from "@/lib/auth/route-guard";
import type { AdminUser, CamperUser } from "@/lib/auth/types";
import { createRouteProxy } from "@/proxy";

const CAMPER: CamperUser = {
  role: "camper",
  id: "00000000-0000-4000-8000-000000000001",
  lgId: "LG-001",
  firstName: "Somchai",
  lastName: "Jaidee",
  nickname: "Chai",
  houseId: "00000000-0000-4000-8000-0000000000a1",
};

const ADMIN: AdminUser = {
  role: "admin",
  id: "00000000-0000-4000-8000-000000000002",
  adminRole: "super_admin",
};

test("matchRouteGroup resolves public, admin, camper, and unknown paths", () => {
  assert.equal(matchRouteGroup("/"), "public");
  assert.equal(matchRouteGroup("/login"), "public");
  assert.equal(matchRouteGroup("/admin/login"), "public");
  assert.equal(matchRouteGroup("/admin/login/"), "public");
  assert.equal(matchRouteGroup("/403"), "public");

  assert.equal(matchRouteGroup("/admin"), "admin");
  assert.equal(matchRouteGroup("/admin/"), "admin");
  assert.equal(matchRouteGroup("/admin/campers/123"), "admin");

  assert.equal(matchRouteGroup("/profile"), "camper");
  assert.equal(matchRouteGroup("/board"), "camper");
  assert.equal(matchRouteGroup("/leaderboard"), "camper");
  assert.equal(matchRouteGroup("/games"), "camper");
  assert.equal(matchRouteGroup("/home"), null);
  assert.equal(matchRouteGroup("/letters/new"), "camper");
  assert.equal(matchRouteGroup("/faq/"), "camper");

  // Segment boundary checks: partial prefix names must not match
  assert.equal(matchRouteGroup("/admin-tools"), null);
  assert.equal(matchRouteGroup("/boarding"), null);
  assert.equal(matchRouteGroup("/unknown-page"), null);
});

test("sanitizeReturnTo accepts safe relative paths and rejects open redirects or loops", () => {
  assert.equal(sanitizeReturnTo("/board"), "/board");
  assert.equal(
    sanitizeReturnTo("/letters/42?tab=inbox"),
    "/letters/42?tab=inbox",
  );

  // Open redirect attempts
  assert.equal(sanitizeReturnTo("https://evil.example/phish"), "/");
  assert.equal(sanitizeReturnTo("//evil.example/phish"), "/");
  assert.equal(sanitizeReturnTo("/\\evil.example"), "/");
  assert.equal(sanitizeReturnTo("/board\nSet-Cookie: a=b"), "/");

  // Redirect loops
  assert.equal(sanitizeReturnTo("/login"), "/");
  assert.equal(sanitizeReturnTo("/login?returnTo=/board"), "/");
  assert.equal(sanitizeReturnTo("/admin/login"), "/");
  assert.equal(sanitizeReturnTo("/403"), "/");

  // Disallowed route groups
  assert.equal(
    sanitizeReturnTo("/admin/campers", "/", { disallowGroups: ["admin"] }),
    "/",
  );
  assert.equal(
    sanitizeReturnTo("/board", "/", { disallowGroups: ["admin"] }),
    "/board",
  );
});

test("sanitizeReturnTo keeps admin logins inside the admin area", () => {
  // Same call as AdminLoginForm.
  const adminReturnTo = (value: string | null) =>
    sanitizeReturnTo(value, "/admin", { disallowGroups: ["camper", "public"] });

  assert.equal(adminReturnTo("/admin/campers?page=2"), "/admin/campers?page=2");
  for (const value of [
    null,
    "/",
    "/board",
    "/admin/login",
    "/admin/../board",
    "https://evil.example/admin",
    "//evil.example/admin",
  ]) {
    assert.equal(adminReturnTo(value), "/admin", String(value));
  }
});

test("buildLoginRedirectPath encodes returnTo and optional reason", () => {
  assert.equal(
    buildLoginRedirectPath("camper", "/board", "?tab=all"),
    "/login?returnTo=%2Fboard%3Ftab%3Dall",
  );
  assert.equal(
    buildLoginRedirectPath("admin", "/admin/campers", "", "session_expired"),
    "/admin/login?returnTo=%2Fadmin%2Fcampers&reason=session_expired",
  );
});

test("evaluateRouteAccess allows public and unmatched routes without a session", () => {
  assert.deepEqual(
    evaluateRouteAccess({ pathname: "/", session: { status: "missing" } }),
    { type: "allow" },
  );
  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/admin/login",
      session: { status: "missing" },
    }),
    { type: "allow" },
  );
  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/not-a-real-page",
      session: { status: "missing" },
    }),
    { type: "allow" },
  );
});

test("evaluateRouteAccess protects camper routes", () => {
  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/board",
      search: "?filter=pinned",
      session: { status: "missing" },
    }),
    {
      type: "redirect",
      location: "/login?returnTo=%2Fboard%3Ffilter%3Dpinned",
    },
  );

  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/profile",
      session: { status: "expired" },
    }),
    {
      type: "redirect",
      location: "/login?returnTo=%2Fprofile&reason=session_expired",
      clearSessionCookie: true,
    },
  );

  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/profile",
      session: { status: "active", user: CAMPER },
    }),
    { type: "allow" },
  );

  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/board",
      session: { status: "active", user: ADMIN },
    }),
    { type: "redirect", location: "/403" },
  );
});

test("evaluateRouteAccess protects admin routes and sends campers to /403", () => {
  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/admin/campers",
      session: { status: "missing" },
    }),
    {
      type: "redirect",
      location: "/admin/login?returnTo=%2Fadmin%2Fcampers",
    },
  );

  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/admin",
      session: { status: "expired" },
    }),
    {
      type: "redirect",
      location: "/admin/login?returnTo=%2Fadmin&reason=session_expired",
      clearSessionCookie: true,
    },
  );

  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/admin/campers",
      session: { status: "active", user: CAMPER },
    }),
    { type: "redirect", location: "/403" },
  );

  assert.deepEqual(
    evaluateRouteAccess({
      pathname: "/admin/campers",
      session: { status: "active", user: ADMIN },
    }),
    { type: "allow" },
  );
});

test("createRouteProxy skips session lookup on public, unmatched, and mock-mode routes", async () => {
  let reads = 0;
  const proxy = createRouteProxy({
    isMockAuth: false,
    readSession: async () => {
      reads++;
      return { status: "missing" };
    },
  });

  const publicRes = await proxy(new NextRequest("https://camp.example/login"));
  assert.equal(publicRes.status, 200);
  const unknownRes = await proxy(
    new NextRequest("https://camp.example/does-not-exist"),
  );
  assert.equal(unknownRes.status, 200);
  assert.equal(reads, 0);

  const mockProxy = createRouteProxy({
    isMockAuth: true,
    readSession: async () => {
      reads++;
      return { status: "missing" };
    },
  });
  const mockRes = await mockProxy(
    new NextRequest("https://camp.example/board"),
  );
  assert.equal(mockRes.status, 200);
  assert.equal(reads, 0);
});

test("createRouteProxy redirects unauthenticated, expired, and wrong-role requests with no-store", async () => {
  const unauthProxy = createRouteProxy({
    isMockAuth: false,
    readSession: async () => ({ status: "missing" }),
  });
  const unauthRes = await unauthProxy(
    new NextRequest("https://camp.example/board?tab=all"),
  );
  assert.equal(unauthRes.status, 307);
  assert.equal(unauthRes.headers.get("cache-control"), "no-store");
  assert.equal(
    unauthRes.headers.get("location"),
    "https://camp.example/login?returnTo=%2Fboard%3Ftab%3Dall",
  );

  const expiredProxy = createRouteProxy({
    isMockAuth: false,
    readSession: async () => ({ status: "expired" }),
  });
  const expiredRes = await expiredProxy(
    new NextRequest("https://camp.example/profile"),
  );
  assert.equal(expiredRes.status, 307);
  assert.equal(expiredRes.headers.get("cache-control"), "no-store");
  assert.equal(
    expiredRes.headers.get("location"),
    "https://camp.example/login?returnTo=%2Fprofile&reason=session_expired",
  );
  const setCookie = expiredRes.headers.get("set-cookie") ?? "";
  assert.match(setCookie, /lg_passport_session=;/);
  assert.match(setCookie, /Max-Age=0/);

  const camperProxy = createRouteProxy({
    isMockAuth: false,
    readSession: async () => ({ status: "active", user: CAMPER }),
  });
  const forbiddenRes = await camperProxy(
    new NextRequest("https://camp.example/admin/campers"),
  );
  assert.equal(forbiddenRes.status, 307);
  assert.equal(forbiddenRes.headers.get("cache-control"), "no-store");
  assert.equal(
    forbiddenRes.headers.get("location"),
    "https://camp.example/403",
  );
});

test("createRouteProxy fails closed with 503 no-store when session lookup throws", async () => {
  const failingProxy = createRouteProxy({
    isMockAuth: false,
    readSession: async () => {
      throw new Error("database unavailable");
    },
  });

  const res = await failingProxy(
    new NextRequest("https://camp.example/admin/campers"),
  );
  assert.equal(res.status, 503);
  assert.equal(res.headers.get("cache-control"), "no-store");
});
