import {
  AUTH_ROUTES,
  buildLoginRedirectPath,
  matchRouteGroup,
} from "@/config/routes";
import type { AuthUser } from "./types";

export type RouteSession =
  | { status: "missing" }
  | { status: "expired" }
  | { status: "active"; user: AuthUser };

export type RouteGuardAction =
  | { type: "allow" }
  | {
      type: "redirect";
      location: string;
      clearSessionCookie?: boolean;
    };

/**
 * Pure decision function for route protection (used by `src/proxy.ts`).
 *
 * Rules:
 * - Public or unknown routes -> allow
 * - Protected camper route:
 *     - missing session -> redirect to `/login?returnTo=...`
 *     - expired session -> redirect to `/login?returnTo=...&reason=session_expired` + clear cookie
 *     - admin session   -> redirect to `/403`
 *     - camper session  -> allow
 * - Protected admin route:
 *     - missing session -> redirect to `/admin/login?returnTo=...`
 *     - expired session -> redirect to `/admin/login?returnTo=...&reason=session_expired` + clear cookie
 *     - camper session  -> redirect to `/403`
 *     - admin session   -> allow
 */
export function evaluateRouteAccess(input: {
  pathname: string;
  search?: string;
  session: RouteSession;
}): RouteGuardAction {
  const { pathname, search = "", session } = input;
  const group = matchRouteGroup(pathname);

  if (!group || group === "public") {
    return { type: "allow" };
  }

  if (session.status === "missing") {
    return {
      type: "redirect",
      location: buildLoginRedirectPath(group, pathname, search),
    };
  }

  if (session.status === "expired") {
    return {
      type: "redirect",
      location: buildLoginRedirectPath(
        group,
        pathname,
        search,
        "session_expired",
      ),
      clearSessionCookie: true,
    };
  }

  if (group === "admin" && session.user.role !== "admin") {
    return { type: "redirect", location: AUTH_ROUTES.forbidden };
  }

  if (group === "camper" && session.user.role !== "camper") {
    return { type: "redirect", location: AUTH_ROUTES.forbidden };
  }

  return { type: "allow" };
}
