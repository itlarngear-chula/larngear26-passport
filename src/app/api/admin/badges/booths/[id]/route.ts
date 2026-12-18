import { type NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin/audit";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { readLoginBody } from "@/lib/auth/login-request";
import { authDatabase } from "@/lib/auth/session";
import {
  isValidUuid,
  parseAdminBoothUpdateInput,
  updateAdminBadgeBooth,
} from "@/lib/badges/admin";

export const runtime = "nodejs";

const MAX_UPDATE_BODY_BYTES = 4096;

function validationErrorResponse(details: Record<string, string>) {
  return NextResponse.json(
    { error: { code: "VALIDATION_ERROR", details } },
    { status: 400, headers: AUTH_NO_STORE },
  );
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdminPermission(request, "badges.write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return validationErrorResponse({ id: "Booth id must be a valid UUID." });
  }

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

  const { oversized, body } = await readLoginBody(
    request,
    MAX_UPDATE_BODY_BYTES,
  );
  if (oversized) {
    return authError("PAYLOAD_TOO_LARGE", 413).response;
  }

  const parsed = parseAdminBoothUpdateInput(body);
  if (!parsed.ok) {
    return validationErrorResponse(parsed.details);
  }

  try {
    const updated = await updateAdminBadgeBooth(
      authDatabase(),
      id,
      auth.user.id,
      parsed.value,
    );
    if (!updated) {
      return authError("NOT_FOUND", 404).response;
    }

    await logAdminAction(auth.user, {
      action: "badges.update",
      entityId: id,
      before: { ...updated.before },
      after: { ...updated.after },
    });

    return NextResponse.json(
      { booth: updated.booth },
      { status: 200, headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Failed to update Admin badge booth", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
