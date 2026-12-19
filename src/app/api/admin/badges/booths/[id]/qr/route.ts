import { type NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin/audit";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import {
  createSupabaseRegenerateQrRepo,
  isValidUuid,
  regenerateAdminBoothQr,
} from "@/lib/badges/admin";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdminPermission(request, "badges.regenerate");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          details: { id: "Booth id must be a valid UUID." },
        },
      },
      { status: 400, headers: AUTH_NO_STORE },
    );
  }

  try {
    const repo = createSupabaseRegenerateQrRepo(authDatabase());
    const outcome = await regenerateAdminBoothQr(repo, id, auth.user.id);
    if (outcome.status === "not_found") {
      return authError("NOT_FOUND", 404).response;
    }
    if (outcome.status === "conflict") {
      return NextResponse.json(
        { error: { code: "CONFLICT" } },
        { status: 409, headers: AUTH_NO_STORE },
      );
    }

    // Record that regeneration occurred without ever logging secret codes.
    await logAdminAction(auth.user, {
      action: "badges.regenerate_qr",
      entityId: id,
      after: { regenerated: true },
    });

    return NextResponse.json(outcome.data, {
      status: 200,
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Failed to regenerate Admin booth QR", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
