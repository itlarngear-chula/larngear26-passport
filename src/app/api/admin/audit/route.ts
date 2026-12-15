import { type NextRequest, NextResponse } from "next/server";

import { listAdminAuditEntries, parseAuditQuery } from "@/lib/admin/audit";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError } from "@/lib/auth/guards";

export async function GET(request: NextRequest) {
  const auth = await requireAdminPermission(request, "audit.read");
  if (!auth.ok) return auth.response;

  const filters = parseAuditQuery(request.nextUrl.searchParams);
  if (!filters) {
    return NextResponse.json(
      { error: { code: "INVALID_QUERY" } },
      { status: 400, headers: AUTH_NO_STORE },
    );
  }

  try {
    const result = await listAdminAuditEntries(auth.user.id, filters);
    if (!result.ok) return authError("FORBIDDEN", 403).response;
    return NextResponse.json(result.page, {
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Admin audit query failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
