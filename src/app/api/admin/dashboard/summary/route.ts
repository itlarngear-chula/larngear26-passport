import { type NextRequest, NextResponse } from "next/server";

import { requireAdminPermission } from "@/lib/admin/permissions";
import { getDashboardSummary } from "@/lib/admin/summary";
import { AUTH_NO_STORE, authError } from "@/lib/auth/guards";

export async function GET(request: NextRequest) {
  const auth = await requireAdminPermission(request, "dashboard.read");
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json(await getDashboardSummary(), {
      headers: AUTH_NO_STORE,
    });
  } catch {
    console.error("Admin dashboard summary query failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}
