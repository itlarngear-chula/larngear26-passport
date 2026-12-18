import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { readLoginBody } from "@/lib/auth/login-request";
import { authDatabase } from "@/lib/auth/session";
import {
  createSupabaseBadgeRepository,
  parseScanBadgeInput,
  processCamperBadgeScan,
} from "@/lib/badges/camper";

export const runtime = "nodejs";

function validationErrorResponse(details?: Record<string, string>) {
  return NextResponse.json(
    { error: { code: "VALIDATION_ERROR", ...(details ? { details } : {}) } },
    { status: 400, headers: AUTH_NO_STORE },
  );
}

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return validationErrorResponse({
      _body: "Content-Type must be application/json.",
    });
  }

  const { oversized, body } = await readLoginBody(request);
  if (oversized) {
    return authError("PAYLOAD_TOO_LARGE", 413).response;
  }

  const parsed = parseScanBadgeInput(body);
  if (!parsed.ok) {
    return validationErrorResponse(parsed.details);
  }

  try {
    const repo = createSupabaseBadgeRepository(authDatabase());
    const outcome = await processCamperBadgeScan(repo, {
      camperId: auth.user.id,
      houseId: auth.user.houseId,
      code: parsed.value.code,
      method: parsed.value.method,
    });

    const headers = new Headers(AUTH_NO_STORE);
    if (outcome.retryAfter) {
      headers.set("Retry-After", String(outcome.retryAfter));
    }

    return NextResponse.json(outcome.body, {
      status: outcome.httpStatus,
      headers,
    });
  } catch (error) {
    console.error("Failed to process camper badge scan", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
