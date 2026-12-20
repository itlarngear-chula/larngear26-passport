# Route Protection & Registration (`IT-01-FE-04`)

Page-level authentication and role-based redirects are handled in `src/proxy.ts` (Next.js 16 Node.js proxy) using the route table in `src/config/routes.ts` and the pure decision helper in `src/lib/auth/route-guard.ts`.

---

## How to Register a New Route

Feature tickets (`[02]`–`[07]`) should **only add route prefixes to `ROUTE_GROUPS` in `src/config/routes.ts`**. Do not modify `src/proxy.ts` or `src/lib/auth/route-guard.ts` when adding pages.

```ts
// src/config/routes.ts
export const ROUTE_GROUPS: Record<RouteGroup, ReadonlyArray<string>> = {
  public: ["/", "/login", "/admin/login", "/403", "/component-preview"],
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
  ],
  admin: ["/admin"],
};
```

### Matching Precedence

1. `public` is evaluated first (so `/admin/login` stays public even though `/admin` is in `admin`).
2. `admin` prefixes match exact path or subpaths (`/admin`, `/admin/campers`, etc.).
3. `camper` prefixes match exact path or subpaths (`/board`, `/letters/new`, etc.).
4. Unmatched paths return `null` and pass through to Next.js so 404 handling works normally.

---

## Redirect Behavior

| Route Group | Session State     | Result                                                                                  |
| ----------- | ----------------- | --------------------------------------------------------------------------------------- |
| `public`    | Any               | Allow (no DB lookup)                                                                    |
| `camper`    | Missing           | Redirect to `/login?returnTo=<encoded-path>`                                            |
| `camper`    | Expired           | Clear cookie, redirect to `/login?returnTo=<encoded-path>&reason=session_expired`       |
| `camper`    | Active (`camper`) | Allow                                                                                   |
| `camper`    | Active (`admin`)  | Redirect to `/403`                                                                      |
| `admin`     | Missing           | Redirect to `/admin/login?returnTo=<encoded-path>`                                      |
| `admin`     | Expired           | Clear cookie, redirect to `/admin/login?returnTo=<encoded-path>&reason=session_expired` |
| `admin`     | Active (`admin`)  | Allow                                                                                   |
| `admin`     | Active (`camper`) | Redirect to `/403`                                                                      |

### Return-to Safety

`sanitizeReturnTo()` in `src/config/routes.ts` only accepts single-leading-slash relative paths (rejecting external URLs, protocol-relative `//`, backslashes, control characters, and `/login`, `/admin/login`, `/403` to prevent open redirects and loops).

`CamperLoginForm` reads `returnTo` from the URL and disallows `admin` paths so campers never bounce straight into `/403`. `AdminLoginForm` does the same in reverse: it disallows `camper` and `public` paths and falls back to `/admin`.

The landing page and camper home share `/`. Visitors see the login link; signed-in campers with completed onboarding see their profile header and camper navigation. Incomplete campers are redirected to `/setup`.

### Mock Mode & Failure Handling

- When `NEXT_PUBLIC_AUTH_MOCK` is enabled in non-production builds, mock sessions live in browser `localStorage` instead of HTTP-only cookies, so `src/proxy.ts` lets requests pass through to client-side `AuthProvider`.
- In production (or when mock mode is off), if the session lookup throws (e.g. database unreachable), `src/proxy.ts` fails closed with `503 Service Unavailable` and `Cache-Control: no-store`.
- Server-side API routes still enforce their own authorization via `requireAuth()` / `requireCamper()` / `requireAdmin()` in `src/lib/auth/guards.ts`.
