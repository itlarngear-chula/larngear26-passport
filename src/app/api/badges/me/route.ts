import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireCamper } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { fetchCamperBadgeCollection } from "@/lib/badges/camper";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const payload = await fetchCamperBadgeCollection(
      authDatabase(),
      auth.user.id,
    );
    return NextResponse.json(payload, {
      status: 200,
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    console.error("Failed to fetch camper badge collection", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
