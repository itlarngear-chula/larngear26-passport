import { NextResponse } from "next/server";
import { AUTH_NO_STORE, authError } from "@/lib/auth/guards";
import { readLoginBody } from "@/lib/auth/login-request";
import { WORDLE_ERROR_STATUS, type WordleFailure } from "./service";

/** Wordle request bodies are tiny; reuse the 1 KiB capped JSON reader. */
export async function readWordleBody(
  request: Request,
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
  const { oversized, body } = await readLoginBody(request);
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
