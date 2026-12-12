import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildLoginRedirectPath,
  matchRouteGroup,
  sanitizeReturnTo,
} from "@/config/routes";
import { evaluateRouteAccess } from "@/lib/auth/route-guard";
import type { AdminUser, CamperUser } from "@/lib/auth/types";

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
