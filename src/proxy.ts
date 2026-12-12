import { type NextRequest, NextResponse } from "next/server";
import { matchRouteGroup } from "@/config/routes";
import { AUTH_NO_STORE } from "@/lib/auth/guards";
import { isMockAuth } from "@/lib/auth/mock";
import { evaluateRouteAccess, type RouteSession } from "@/lib/auth/route-guard";
import { clearSessionCookie, readSession } from "@/lib/auth/session";

export type RouteProxyDeps = {
  readSession: (request: NextRequest) => Promise<RouteSession>;
  isMockAuth: boolean;
};

export function createRouteProxy(
  deps: Partial<RouteProxyDeps> = {},
): (request: NextRequest) => Promise<NextResponse> {
  const sessionReader = deps.readSession ?? readSession;
  const mockMode = deps.isMockAuth ?? isMockAuth;

  return async function routeProxy(request: NextRequest) {
    const { pathname, search } = request.nextUrl;
    const group = matchRouteGroup(pathname);

    // Public or unmatched routes skip session lookup completely.
    if (!group || group === "public") {
      return NextResponse.next();
    }

    // In non-production mock mode, sessions live in browser localStorage rather
    // than an HTTP-only cookie, so server-side proxy lets client auth handle it.
    if (mockMode) {
      return NextResponse.next();
    }

    let session: RouteSession;
    try {
      session = await sessionReader(request);
    } catch (error) {
      console.error("Route protection session lookup failed", error);
      return new NextResponse("Service Unavailable", {
        status: 503,
        headers: AUTH_NO_STORE,
      });
    }

    const action = evaluateRouteAccess({ pathname, search, session });
    if (action.type === "allow") {
      return NextResponse.next();
    }

    const redirectUrl = new URL(action.location, request.url);
    const response = NextResponse.redirect(redirectUrl, {
      headers: AUTH_NO_STORE,
    });

    if (action.clearSessionCookie) {
      clearSessionCookie(response);
    }

    return response;
  };
}

export const proxy = createRouteProxy();

export const config = {
  matcher: [
    /*
     * Run on page routes only; skip API handlers, Next.js internals,
     * and static assets in public/.
     */
    "/((?!api|_next/static|_next/image|favicon\\.ico|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)",
  ],
};
