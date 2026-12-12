import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireCamper } from "@/lib/auth/guards";
import { validationErrorResponse } from "@/lib/camper/profile";
import {
  fetchMyHouseMembers,
  parseMembersPagination,
} from "@/lib/houses/house";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  const parsed = parseMembersPagination(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return validationErrorResponse(parsed.details);
  }

  try {
    const result = await fetchMyHouseMembers(auth.user.houseId, parsed.value);
    return NextResponse.json(result, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to fetch house members", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
