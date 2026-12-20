/**
 * Central route access configuration (IT-01-FE-04).
 *
 * Feature tickets should only add route prefixes to the appropriate group
 * below instead of editing `src/proxy.ts` or `src/lib/auth/route-guard.ts`.
 * See `docs/routes.md` for conventions.
 */

export type RouteGroup = "public" | "camper" | "admin";

export const AUTH_ROUTES = {
  camperLogin: "/login",
  adminLogin: "/admin/login",
  forbidden: "/403",
  camperHome: "/",
  adminHome: "/admin",
} as const;

export const ROUTE_GROUPS: Record<RouteGroup, ReadonlyArray<string>> = {
  /**
   * Accessible without authentication.
   * Evaluated before protected prefixes so `/admin/login` stays public
   * even though `/admin` is protected.
   */
  public: [
    "/",
    AUTH_ROUTES.camperLogin,
    AUTH_ROUTES.adminLogin,
    AUTH_ROUTES.forbidden,
    "/component-preview",
  ],

  /** Routes requiring an authenticated Camper session. */
  camper: [
    "/games",
    "/setup",
    "/profile",
    "/house",
    "/board",
    "/leaderboard",
    "/wrap",
    "/letters",
    "/faq",
    "/badges",
    "/games/waste-sorting",
  ],

  /** Routes requiring an authenticated Admin session. */
  admin: [
    "/admin",
    "/admin/campers",
    "/admin/houses",
    "/admin/badges",
    "/admin/gear",
    "/admin/messages",
    "/admin/wrap",
    "/admin/letters",
    "/admin/faq",
    "/admin/wordle",
    "/admin/admins",
    "/admin/audit",
  ],
};

const NON_RETURNABLE_PREFIXES: ReadonlyArray<string> = [
  AUTH_ROUTES.camperLogin,
  AUTH_ROUTES.adminLogin,
  AUTH_ROUTES.forbidden,
];

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Resolves which access group owns `pathname`, or `null` if unmatched
 * (unmatched routes pass through so Next.js renders its normal 404).
 *
 * Precedence:
 * 1. Exact or prefix match in `public` (e.g. `/admin/login` wins over `/admin`)
 * 2. `admin` prefixes
 * 3. `camper` prefixes
 */
export function matchRouteGroup(pathname: string): RouteGroup | null {
  const normalized = normalizePathname(pathname);

  for (const prefix of ROUTE_GROUPS.public) {
    if (matchesPrefix(normalized, prefix)) return "public";
  }
  for (const prefix of ROUTE_GROUPS.admin) {
    if (matchesPrefix(normalized, prefix)) return "admin";
  }
  for (const prefix of ROUTE_GROUPS.camper) {
    if (matchesPrefix(normalized, prefix)) return "camper";
  }

  return null;
}

/**
 * Validates a `returnTo` query value so redirects stay same-origin and
 * never bounce back into login or 403 pages.
 */
export function sanitizeReturnTo(
  value: string | null | undefined,
  fallback = "/",
  options?: { disallowGroups?: ReadonlyArray<RouteGroup> },
): string {
  if (!value) return fallback;
  const trimmed = value.trim();

  // Must be a single-leading-slash relative path without backslashes or control chars.
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "http://localhost");
  } catch {
    return fallback;
  }

  // Ensure parsing did not resolve to an external origin.
  if (parsed.origin !== "http://localhost") return fallback;

  const normalizedPath = normalizePathname(parsed.pathname);
  for (const blocked of NON_RETURNABLE_PREFIXES) {
    if (matchesPrefix(normalizedPath, blocked)) return fallback;
  }

  if (options?.disallowGroups && options.disallowGroups.length > 0) {
    const group = matchRouteGroup(normalizedPath);
    if (group && options.disallowGroups.includes(group)) {
      return fallback;
    }
  }

  return `${parsed.pathname}${parsed.search}`;
}

export function buildLoginRedirectPath(
  group: "camper" | "admin",
  pathname: string,
  search = "",
  reason?: "session_expired",
): string {
  const loginPath =
    group === "admin" ? AUTH_ROUTES.adminLogin : AUTH_ROUTES.camperLogin;
  const params = new URLSearchParams();

  const candidate = sanitizeReturnTo(`${pathname}${search}`, "");
  if (candidate) {
    params.set("returnTo", candidate);
  }
  if (reason) {
    params.set("reason", reason);
  }

  const query = params.toString();
  return query ? `${loginPath}?${query}` : loginPath;
}
