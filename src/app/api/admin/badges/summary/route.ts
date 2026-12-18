import { type NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { getAdminBadgeSummary } from "@/lib/badges/admin";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await requireAdminPermission(request, "badges.read");
  if (!auth.ok) return auth.response;

  try {
    const summary = await getAdminBadgeSummary(authDatabase());
    return NextResponse.json(summary, {
      status: 200,
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Failed to fetch Admin badge summary", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
