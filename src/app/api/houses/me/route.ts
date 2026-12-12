import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireCamper } from "@/lib/auth/guards";
import { fetchMyHouse } from "@/lib/houses/house";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const result = await fetchMyHouse(auth.user.houseId);
    return NextResponse.json(result, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to fetch camper house", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
