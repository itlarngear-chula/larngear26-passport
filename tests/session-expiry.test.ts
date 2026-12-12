import { test } from "node:test";
import assert from "node:assert/strict";
import { AuthError } from "@/lib/auth/errors";
import {
  isSessionExpiredError,
  notifySessionExpired,
  resolveLogoutRedirectPath,
  resolveSessionExpiredLoginPath,
  subscribeSessionExpired,
} from "@/lib/auth/session-expiry";

test("isSessionExpiredError detects AuthError and generic code-bearing errors", () => {
  assert.equal(
    isSessionExpiredError(new AuthError("SESSION_EXPIRED", 401)),
    true,
  );
  assert.equal(isSessionExpiredError({ code: "SESSION_EXPIRED" }), true);

  assert.equal(
    isSessionExpiredError(new AuthError("UNAUTHORIZED", 401)),
    false,
  );
  assert.equal(isSessionExpiredError(new Error("SESSION_EXPIRED")), false);
  assert.equal(isSessionExpiredError(null), false);
  assert.equal(isSessionExpiredError("SESSION_EXPIRED"), false);
});

test("resolveSessionExpiredLoginPath routes campers and admins with safe returnTo", () => {
  assert.equal(
    resolveSessionExpiredLoginPath("/board", "?tab=all", "camper"),
    "/login?returnTo=%2Fboard%3Ftab%3Dall",
  );
  assert.equal(
    resolveSessionExpiredLoginPath("/admin/campers", "", "admin"),
    "/admin/login?returnTo=%2Fadmin%2Fcampers",
  );
  // Admin role on a public route still goes to /admin/login
  assert.equal(
    resolveSessionExpiredLoginPath("/", "", "admin"),
    "/admin/login?returnTo=%2F",
  );
  // Already on login page: no returnTo loop
  assert.equal(
    resolveSessionExpiredLoginPath("/login", "?returnTo=/board", "camper"),
    "/login",
  );
  assert.equal(
    resolveSessionExpiredLoginPath("/admin/login", "", "admin"),
    "/admin/login",
  );
});

test("resolveLogoutRedirectPath sends admins to /admin/login and campers to /login", () => {
  assert.equal(resolveLogoutRedirectPath("admin"), "/admin/login");
  assert.equal(resolveLogoutRedirectPath("camper"), "/login");
  assert.equal(resolveLogoutRedirectPath(null), "/login");
});

test("subscribeSessionExpired receives notifications and cleans up on unsubscribe", () => {
  let calls = 0;
  const unsubscribe = subscribeSessionExpired(() => {
    calls++;
  });

  notifySessionExpired();
  assert.equal(calls, 1);

  unsubscribe();
  notifySessionExpired();
  assert.equal(calls, 1);
});
