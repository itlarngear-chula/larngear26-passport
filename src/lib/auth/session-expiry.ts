import {
  AUTH_ROUTES,
  buildLoginRedirectPath,
  matchRouteGroup,
} from "@/config/routes";
import { AuthError } from "./errors";
import type { Role } from "./types";

type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();

/**
 * Returns true if `error` represents a `SESSION_EXPIRED` API error,
 * whether thrown as `AuthError` or by another feature client exposing `.code`.
 */
export function isSessionExpiredError(error: unknown): boolean {
  if (error instanceof AuthError) {
    return error.code === "SESSION_EXPIRED";
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    return (error as { code?: unknown }).code === "SESSION_EXPIRED";
  }
  return false;
}

/** Notify global listeners (e.g. `SessionExpiredModal`) that the session expired. */
export function notifySessionExpired(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Subscribe to global `SESSION_EXPIRED` events. Returns an unsubscribe function. */
export function subscribeSessionExpired(
  listener: SessionExpiredListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Determines which login page to redirect to when a session expires,
 * preserving the current path as a safe `returnTo` query parameter.
 */
export function resolveSessionExpiredLoginPath(
  pathname: string,
  search = "",
  role?: Role | null,
): string {
  const group = matchRouteGroup(pathname);
  const targetGroup: "camper" | "admin" =
    group === "admin" || role === "admin" ? "admin" : "camper";

  if (
    pathname === AUTH_ROUTES.camperLogin ||
    pathname === AUTH_ROUTES.adminLogin
  ) {
    return targetGroup === "admin"
      ? AUTH_ROUTES.adminLogin
      : AUTH_ROUTES.camperLogin;
  }

  return buildLoginRedirectPath(targetGroup, pathname, search);
}

/**
 * Determines the post-logout destination based on the role that just signed out.
 */
export function resolveLogoutRedirectPath(role?: Role | null): string {
  return role === "admin" ? AUTH_ROUTES.adminLogin : AUTH_ROUTES.camperLogin;
}
