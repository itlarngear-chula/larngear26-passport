import { type NextRequest, NextResponse } from "next/server";
import type { ApiErrorCode, ApiErrorBody } from "./types";
import { readSession, clearSessionCookie } from "./session";

export const AUTH_NO_STORE = { "Cache-Control": "no-store" };

export function authError(
  code: ApiErrorCode,
  status: number,
  retryAfter?: number,
) {
  const headers = new Headers(AUTH_NO_STORE);
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return {
    ok: false,
    response: NextResponse.json({ error: { code } } satisfies ApiErrorBody, {
      status,
      headers,
    }),
  } as const;
}

export async function requireAuth(request: NextRequest) {
  try {
    const session = await readSession(request);
    if (session.status === "missing") return authError("UNAUTHORIZED", 401);
    if (session.status === "expired") {
      const error = authError("SESSION_EXPIRED", 401);
      clearSessionCookie(error.response);
      return error;
    }
    return { ok: true, user: session.user } as const;
  } catch (error) {
    console.error("Session validation failed", error);
    return authError("INTERNAL_ERROR", 500);
  }
}

export async function requireCamper(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;
  if (auth.user.role !== "camper") return authError("FORBIDDEN", 403);
  return { ok: true, user: auth.user } as const;
}

export async function requireAdmin(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;
  if (auth.user.role !== "admin") return authError("FORBIDDEN", 403);
  return { ok: true, user: auth.user } as const;
}

/** Auth mutations require a same-origin browser signal; reject conflicting headers. */
export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const expected = new URL(request.url).origin;
  if (
    (site && site !== "same-origin" && site !== "none") ||
    (origin !== null && origin !== expected) ||
    (origin === null && site !== "same-origin")
  ) {
    return authError("FORBIDDEN", 403);
  }
  return { ok: true } as const;
}
