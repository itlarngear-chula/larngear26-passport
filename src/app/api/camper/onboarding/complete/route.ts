import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import {
  updateCamperProfile,
  validateOnboardingInput,
  validationErrorResponse,
} from "@/lib/camper/profile";

export async function POST(request: NextRequest) {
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

  const validated = validateOnboardingInput(body);
  if (!validated.ok) {
    return validationErrorResponse(validated.details);
  }

  try {
    const updated = await updateCamperProfile(auth.user.id, {
      ...validated.value,
      onboarding_completed_at: new Date().toISOString(),
    });
    if (!updated) return authError("ACCOUNT_NOT_FOUND", 404).response;
    return NextResponse.json(updated, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to complete camper onboarding", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
