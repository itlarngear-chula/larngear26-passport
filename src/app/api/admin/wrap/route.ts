import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireAdmin } from "@/lib/auth/guards";
import { fetchAdminWrapList } from "@/lib/wrap/admin-read";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json(await fetchAdminWrapList(), {
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Failed to load Admin Wrap list", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
