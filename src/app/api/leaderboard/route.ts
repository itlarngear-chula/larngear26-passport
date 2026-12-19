import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireCamper } from "@/lib/auth/guards";
import { getLeaderboard } from "@/lib/leaderboard/read";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const houses = await getLeaderboard();
    // ownHouseId comes from the session only; it is never read from the request.
    return NextResponse.json(
      { houses, ownHouseId: auth.user.houseId },
      { status: 200, headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Failed to fetch leaderboard", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
