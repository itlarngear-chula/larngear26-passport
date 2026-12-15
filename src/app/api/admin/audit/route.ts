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
    return NextResponse.json(await listAdminAuditEntries(filters), {
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Admin audit query failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
