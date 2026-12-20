import { type NextRequest, NextResponse } from "next/server";
import { authError, requireCamper } from "@/lib/auth/guards";
import { fetchMyWrap } from "@/lib/wrap/read";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const wrap = await fetchMyWrap(auth.user.houseId, auth.user.id);
    return NextResponse.json(wrap, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Failed to fetch camper Wrap", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
