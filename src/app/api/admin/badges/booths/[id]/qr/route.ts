import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/auth/guards";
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

  const auth = await requireAdmin(request);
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
    const regenerated = await regenerateAdminBoothQr(repo, id, auth.user.id);
    if (!regenerated) {
      return authError("NOT_FOUND", 404).response;
    }

    return NextResponse.json(regenerated, {
      status: 200,
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Failed to regenerate Admin booth QR", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
