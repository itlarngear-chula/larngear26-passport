import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireAdmin } from "@/lib/auth/guards";
import { fetchAdminHouseWrap } from "@/lib/wrap/admin-read";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ houseId: string }> },
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { houseId } = await params;
  if (!UUID.test(houseId)) return authError("VALIDATION_ERROR", 400).response;

  try {
    const detail = await fetchAdminHouseWrap(houseId);
    if (!detail) return authError("NOT_FOUND", 404).response;

    return NextResponse.json(detail, { headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to load Admin Wrap house detail", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
