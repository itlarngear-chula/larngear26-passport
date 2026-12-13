import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { reorderAdminFaqItems, validateReorderInput } from "@/lib/faq/admin";
import { faqErrorResponse, faqValidationErrorResponse } from "@/lib/faq/faq";

export async function PUT(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return faqValidationErrorResponse({ _body: "Invalid JSON body." });
  }

  const validated = validateReorderInput(body);
  if (!validated.ok) return faqValidationErrorResponse(validated.details);

  try {
    const result = await reorderAdminFaqItems(validated.value, auth.user.id);
    if (!result.ok) return faqErrorResponse("NOT_FOUND", 404);
    return NextResponse.json(
      { updatedCount: result.updatedCount },
      { status: 200, headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Failed to reorder FAQ items", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
