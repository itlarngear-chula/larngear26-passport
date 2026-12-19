import { type NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { readLoginBody } from "@/lib/auth/login-request";
import {
  type AdminWordleRepository,
  createSupabaseAdminWordleRepository,
} from "./admin";
import { WORDLE_ERROR_STATUS, type WordleFailure } from "./service";

/** Wordle request bodies are tiny; reuse the capped JSON reader (1 KiB by default). */
export async function readWordleBody(
  request: Request,
  maxBytes?: number,
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return {
      ok: false,
      response: wordleErrorResponse({
        ok: false,
        code: "VALIDATION_ERROR",
        details: { _body: "Content-Type must be application/json." },
      }),
    };
  }
  const { oversized, body } = await readLoginBody(request, maxBytes);
  if (oversized) {
    return {
      ok: false,
      response: authError("PAYLOAD_TOO_LARGE", 413).response,
    };
  }
  return { ok: true, body };
}

export function wordleErrorResponse(error: WordleFailure): NextResponse {
  const headers = new Headers(AUTH_NO_STORE);
  if (error.retryAfter) headers.set("Retry-After", String(error.retryAfter));
  return NextResponse.json(
    {
      error: {
        code: error.code,
        ...(error.details ? { details: error.details } : {}),
        ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}),
      },
    },
    { status: WORDLE_ERROR_STATUS[error.code], headers },
  );
}

export function wordleJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: AUTH_NO_STORE });
}

/**
 * Runs an /api/admin/wordle/* handler. Every route needs an Admin session with
 * `wordle.manage` (both Admin roles; campers get 403 FORBIDDEN) and, for
 * anything but GET, a same-origin request.
 */
export async function withAdminWordle(
  request: NextRequest,
  label: string,
  run: (context: {
    adminId: string;
    repo: AdminWordleRepository;
  }) => Promise<Response>,
): Promise<Response> {
  const auth = await requireAdminPermission(request, "wordle.manage");
  if (!auth.ok) return auth.response;
  if (request.method !== "GET") {
    const origin = requireSameOrigin(request);
    if (!origin.ok) return origin.response;
  }
  try {
    return await run({
      adminId: auth.user.id,
      repo: createSupabaseAdminWordleRepository(authDatabase()),
    });
  } catch (error) {
    console.error(`Admin Wordle: could not ${label}`, error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
