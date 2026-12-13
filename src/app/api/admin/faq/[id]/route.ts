import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/auth/guards";
import {
  isValidUuid,
  softDeleteAdminFaq,
  updateAdminFaq,
  validateUpdateFaq,
} from "@/lib/faq/admin";
import { faqErrorResponse, faqValidationErrorResponse } from "@/lib/faq/faq";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return faqValidationErrorResponse({ id: "FAQ ID must be a valid UUID." });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return faqValidationErrorResponse({ _body: "Invalid JSON body." });
  }

  const validated = validateUpdateFaq(body);
  if (!validated.ok) return faqValidationErrorResponse(validated.details);

  try {
    const faq = await updateAdminFaq(id, validated.value, auth.user.id);
    if (!faq) return faqErrorResponse("NOT_FOUND", 404);
    return NextResponse.json({ faq }, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to update FAQ", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return faqValidationErrorResponse({ id: "FAQ ID must be a valid UUID." });
  }

  try {
    const faq = await softDeleteAdminFaq(id, auth.user.id);
    if (!faq) return faqErrorResponse("NOT_FOUND", 404);
    return NextResponse.json({ faq }, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to delete FAQ", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
