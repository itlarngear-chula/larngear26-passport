import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import {
  fetchCamperProfile,
  updateCamperProfile,
  validateProfilePatch,
  validationErrorResponse,
} from "@/lib/camper/profile";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const result = await fetchCamperProfile(auth.user.id);
    if (!result) return authError("ACCOUNT_NOT_FOUND", 404).response;
    return NextResponse.json(result, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to fetch camper profile", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export async function PATCH(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return validationErrorResponse({ _body: "Invalid JSON body." });
  }

  const validated = validateProfilePatch(body);
  if (!validated.ok) {
    return validationErrorResponse(validated.details);
  }

  try {
    const updated = await updateCamperProfile(auth.user.id, validated.value);
    if (!updated) return authError("ACCOUNT_NOT_FOUND", 404).response;
    return NextResponse.json(updated, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to update camper profile", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
